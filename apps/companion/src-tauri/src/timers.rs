//! Timers: the countdown clock, the overlay and the finish sound.
//!
//! The rules (limits, what start/pause/reset do) are in `core::timers`. This
//! file only ticks the clock, opens the overlay and emits events. A timer
//! starts only from the player's action: a button or a global hotkey.
//! Covered by manual UAT, like `runtime.rs` (`WINDOWS-UAT.md`).

use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalSize, WebviewUrl, WebviewWindowBuilder,
};
use tibiarise_companion_core::timers::{Run, Runner, Sound, Timer, TimerError, Timers};

use crate::runtime::Companion;

const TICK: Duration = Duration::from_millis(250);
/// The overlay stays a moment after the last timer ends so its sound plays.
const LINGER: Duration = Duration::from_secs(3);
const OVERLAY: &str = "timers";
const OVERLAY_WIDTH: u32 = 280;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TimerRow {
    #[serde(flatten)]
    pub timer: Timer,
    /// stopped, running, paused or done
    pub state: &'static str,
    pub remaining_ms: Option<u64>,
}

#[derive(Clone, Serialize)]
pub struct TimersView {
    pub timers: Vec<TimerRow>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum TimerAction {
    Add { name: String, seconds: u32, sound: Sound },
    Edit { id: String, name: Option<String>, seconds: Option<u32>, sound: Option<Sound> },
    SetHotkey { id: String, hotkey: Option<String> },
    Remove { id: String },
    Toggle { id: String },
    Reset { id: String },
}

#[derive(Clone, Serialize)]
struct Finished {
    id: String,
    name: String,
    sound: Sound,
}

struct Live {
    runner: Runner,
    overlay_until: Option<Instant>,
    overlay_height: u32,
}

pub struct TimersHost {
    handle: AppHandle,
    companion: Arc<Companion>,
    path: PathBuf,
    timers: Mutex<Timers>,
    live: Mutex<Live>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl TimersHost {
    pub fn start(handle: AppHandle, companion: Arc<Companion>, data_dir: PathBuf) -> Arc<Self> {
        let path = data_dir.join("timers.json");
        let host = Arc::new(Self {
            handle,
            companion,
            timers: Mutex::new(Timers::load(&path)),
            path,
            live: Mutex::new(Live {
                runner: Runner::default(),
                overlay_until: None,
                overlay_height: 0,
            }),
        });
        let worker = host.clone();
        thread::spawn(move || loop {
            thread::sleep(TICK);
            worker.tick();
        });
        host
    }

    pub fn view(&self) -> TimersView {
        let now = Instant::now();
        let timers = lock(&self.timers).timers.clone();
        let live = lock(&self.live);
        TimersView {
            timers: timers
                .into_iter()
                .map(|timer| {
                    let run = live.runner.get(&timer.id);
                    let remaining_ms = live
                        .runner
                        .remaining(&timer.id, now)
                        .map(|left| left.as_millis() as u64);
                    let state = match run {
                        None => "stopped",
                        Some(Run::Running { .. }) => "running",
                        Some(Run::Paused { .. }) => "paused",
                        Some(Run::Done) => "done",
                    };
                    TimerRow { timer, state, remaining_ms }
                })
                .collect(),
        }
    }

    fn emit(&self) {
        let _ = self.handle.emit("timers-changed", self.view());
    }

    fn save(&self) {
        if let Err(error) = lock(&self.timers).save(&self.path) {
            log::warn!("could not save timers: {error:#}");
        }
    }

    pub fn hotkeys(&self) -> Vec<String> {
        lock(&self.timers)
            .timers
            .iter()
            .filter_map(|timer| timer.hotkey.clone())
            .collect()
    }

    /// The player's hotkey press: starts, pauses or resumes that timer.
    pub fn toggle_where(&self, matches: impl Fn(&str) -> bool) -> bool {
        let id = lock(&self.timers)
            .timers
            .iter()
            .find(|timer| timer.hotkey.as_deref().is_some_and(&matches))
            .map(|timer| timer.id.clone());
        match id {
            Some(id) => {
                self.toggle(&id);
                true
            }
            None => false,
        }
    }

    fn toggle(&self, id: &str) {
        let Some(seconds) = lock(&self.timers).get(id).map(|timer| timer.seconds) else {
            return;
        };
        lock(&self.live).runner.toggle(id, seconds, Instant::now());
        self.tick();
    }

    pub fn act(&self, action: TimerAction) -> Result<TimersView, String> {
        let result: Result<(), TimerError> = {
            let mut timers = lock(&self.timers);
            match action {
                TimerAction::Add { name, seconds, sound } => {
                    timers.add(&name, seconds, sound).map(|_| ())
                }
                TimerAction::Edit { id, name, seconds, sound } => {
                    let changed = seconds.is_some();
                    let edited = timers.edit(&id, name.as_deref(), seconds, sound);
                    if edited.is_ok() && changed {
                        // A new duration starts from a clean clock.
                        lock(&self.live).runner.reset(&id);
                    }
                    edited
                }
                TimerAction::SetHotkey { id, hotkey } => timers.set_hotkey(&id, hotkey),
                TimerAction::Remove { id } => timers.remove(&id).map(|()| {
                    lock(&self.live).runner.forget(&id);
                }),
                TimerAction::Toggle { id } => {
                    let seconds = timers.get(&id).map(|timer| timer.seconds);
                    drop(timers);
                    return match seconds {
                        Some(_) => {
                            self.toggle(&id);
                            Ok(self.view())
                        }
                        None => Err(TimerError::NotFound.to_string()),
                    };
                }
                TimerAction::Reset { id } => {
                    lock(&self.live).runner.reset(&id);
                    Ok(())
                }
            }
        };
        result.map_err(|error| error.to_string())?;
        self.save();
        self.tick();
        Ok(self.view())
    }

    pub fn moved(&self, x: i32, y: i32) {
        self.companion.lock().settings.timers_position = Some((x, y));
        self.companion.save_settings();
    }

    /// Advances the clock, announces what reached zero and keeps the overlay
    /// open while anything runs.
    fn tick(&self) {
        let now = Instant::now();
        let (finished, active, linger) = {
            let mut live = lock(&self.live);
            let finished = live.runner.tick(now);
            let active = live.runner.active();
            if !finished.is_empty() {
                live.overlay_until = Some(now + LINGER);
            }
            if active {
                live.overlay_until = None;
            }
            let linger = live.overlay_until.is_some_and(|until| until > now);
            (finished, active, linger)
        };
        if active || linger || !finished.is_empty() {
            self.show_overlay();
            self.emit();
        } else {
            self.close_overlay();
        }
        for id in finished {
            let timer = lock(&self.timers).get(&id).cloned();
            if let Some(timer) = timer {
                let _ = self.handle.emit(
                    "timer-finished",
                    Finished { id: timer.id, name: timer.name, sound: timer.sound },
                );
            }
        }
    }

    fn close_overlay(&self) {
        lock(&self.live).overlay_height = 0;
        if let Some(window) = self.handle.get_webview_window(OVERLAY) {
            let _ = window.close();
        }
    }

    fn show_overlay(&self) {
        let rows = lock(&self.timers).timers.len().clamp(1, 8) as u32;
        let height = 48 + rows * 34;
        let window = match self.handle.get_webview_window(OVERLAY) {
            Some(window) => window,
            None => {
                let (x, y) = self.companion.lock().settings.timers_position.unwrap_or((24, 220));
                let builder = WebviewWindowBuilder::new(
                    &self.handle,
                    OVERLAY,
                    WebviewUrl::App("index.html?view=timers".into()),
                )
                .title("Timers")
                .inner_size(f64::from(OVERLAY_WIDTH), f64::from(height))
                .position(f64::from(x), f64::from(y))
                .decorations(false)
                .resizable(false)
                .maximizable(false)
                .minimizable(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .shadow(false)
                .focused(false)
                .background_color(tauri::window::Color(22, 23, 26, 255));
                // The finish sound plays in this page without a click.
                #[cfg(windows)]
                let builder = builder.additional_browser_args(
                    "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required",
                );
                match builder.build() {
                    Ok(window) => window,
                    Err(error) => {
                        log::error!("could not open the timers overlay: {error}");
                        return;
                    }
                }
            }
        };
        let mut live = lock(&self.live);
        if live.overlay_height != height {
            live.overlay_height = height;
            let _ = window.set_size(PhysicalSize::new(OVERLAY_WIDTH, height));
        }
    }
}

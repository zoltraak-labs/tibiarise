//! Timers: the countdown clock and the finish sound.
//!
//! The rules (limits, what start/pause/reset do) are in `core::timers`. This
//! file ticks the clock, plays the sound, keeps the runs on disk and owns the
//! small list over the game. That window is transparent and always lets the
//! mouse through. A timer starts only from the player's action: a button or
//! a global hotkey. Covered by manual UAT, like `runtime.rs` (`WINDOWS-UAT.md`).

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};
use tibiarise_companion_core::mirror::model::Point;
use tibiarise_companion_core::sound::{self, Cue};
use tibiarise_companion_core::timers::{
    Run, Runner, SavedRun, Sound, Timer, TimerChange, TimerError, Timers,
};

use crate::mirrors::MirrorHost;
use crate::runtime::Companion;

const TICK: Duration = Duration::from_millis(100);
/// While a timer runs the windows count by themselves between these.
const EMIT_EVERY: u32 = 5;
pub const OVERLAY: &str = "timers";
/// Room for eight rows. The window is transparent and ignores the mouse, so
/// its empty part is never in the way.
const OVERLAY_SIZE: (f64, f64) = (240.0, 300.0);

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
#[serde(rename_all = "camelCase")]
pub struct TimersView {
    pub timers: Vec<TimerRow>,
    pub volume: u8,
    pub restart: bool,
    pub numbers_only: bool,
    /// Where the list sits on the screen, in physical pixels.
    pub position: Point,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum TimerAction {
    Add {
        name: String,
        seconds: u32,
        sound: Sound,
        hotkey: Option<String>,
        /// The mirror it counts under, when created from one.
        area: Option<String>,
    },
    Edit { id: String, change: TimerChange },
    SetHotkey { id: String, hotkey: Option<String> },
    Remove { id: String },
    Toggle { id: String },
    Reset { id: String },
    /// Plays a sound once so the player can pick one.
    Preview { sound: Sound },
    Settings {
        volume: Option<u8>,
        restart: Option<bool>,
        numbers_only: Option<bool>,
        position: Option<Point>,
    },
}

#[derive(Clone, Serialize)]
struct Finished {
    id: String,
    name: String,
}

pub struct TimersHost {
    handle: AppHandle,
    companion: Arc<Companion>,
    path: PathBuf,
    runs_path: PathBuf,
    timers: Mutex<Timers>,
    runner: Mutex<Runner>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_millis() as u64)
}

impl TimersHost {
    pub fn start(handle: AppHandle, companion: Arc<Companion>, data_dir: PathBuf) -> Arc<Self> {
        let path = data_dir.join("timers.json");
        let runs_path = data_dir.join("timer-runs.json");
        let timers = Timers::load(&path);
        let mut saved: HashMap<String, SavedRun> = fs::read_to_string(&runs_path)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default();
        saved.retain(|id, _| timers.get(id).is_some());
        let host = Arc::new(Self {
            handle,
            companion,
            timers: Mutex::new(timers),
            path,
            runs_path,
            runner: Mutex::new(Runner::restored(saved, Instant::now(), now_ms())),
        });
        let worker = host.clone();
        thread::spawn(move || {
            let mut beat = 0;
            loop {
                thread::sleep(TICK);
                beat = (beat + 1) % EMIT_EVERY;
                worker.tick(beat == 0);
            }
        });
        host
    }

    pub fn view(&self) -> TimersView {
        let now = Instant::now();
        let (volume, restart, numbers_only, position) = {
            let settings = &self.companion.lock().settings;
            (
                settings.timers_volume,
                settings.timers_restart,
                settings.timers_numbers_only,
                settings.timers_position,
            )
        };
        let position = position.map_or_else(|| self.default_position(), |(x, y)| Point { x, y });
        let timers = lock(&self.timers).timers.clone();
        let runner = lock(&self.runner);
        TimersView {
            timers: timers
                .into_iter()
                .map(|timer| {
                    let remaining_ms = runner
                        .remaining(&timer.id, now)
                        .map(|left| left.as_millis() as u64);
                    let state = match runner.get(&timer.id) {
                        None => "stopped",
                        Some(Run::Running { .. }) => "running",
                        Some(Run::Paused { .. }) => "paused",
                        Some(Run::Done { .. }) => "done",
                    };
                    TimerRow { timer, state, remaining_ms }
                })
                .collect(),
            volume,
            restart,
            numbers_only,
            position,
        }
    }

    /// Below the character, a little to the left, on the main screen.
    fn default_position(&self) -> Point {
        self.handle
            .primary_monitor()
            .ok()
            .flatten()
            .map_or(Point { x: 640, y: 640 }, |monitor| Point {
                x: monitor.position().x + (monitor.size().width * 2 / 5) as i32,
                y: monitor.position().y + (monitor.size().height * 3 / 5) as i32,
            })
    }

    /// The list over the game exists while there is any timer, so a hotkey
    /// shows its countdown at once. It is empty while nothing runs.
    fn keep_overlay(&self) {
        let wanted = !lock(&self.timers).timers.is_empty();
        let window = self.handle.get_webview_window(OVERLAY);
        match (wanted, window) {
            (false, Some(window)) => {
                let _ = window.close();
            }
            (true, None) => self.open_overlay(),
            _ => {}
        }
    }

    fn open_overlay(&self) {
        let at = self.view().position;
        let built = WebviewWindowBuilder::new(
            &self.handle,
            OVERLAY,
            WebviewUrl::App("index.html?view=timers".into()),
        )
        .title("Timers")
        .inner_size(OVERLAY_SIZE.0, OVERLAY_SIZE.1)
        .decorations(false)
        .resizable(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(false)
        .focused(false)
        .visible(false)
        .build();
        match built {
            Ok(window) => {
                let _ = window.set_position(PhysicalPosition::new(at.x, at.y));
                let _ = window.set_ignore_cursor_events(true);
                crate::overlays::apply(&self.handle);
            }
            Err(error) => log::error!("could not open the timers list: {error}"),
        }
    }

    fn emit(&self) {
        let view = self.view();
        // A mirror with a timer on the clock makes room for its countdown.
        let strips: HashSet<String> = view
            .timers
            .iter()
            .filter(|row| row.state != "stopped")
            .filter_map(|row| row.timer.area.clone())
            .collect();
        let _ = self.handle.emit("timers-changed", view);
        if let Some(mirrors) = self.handle.try_state::<Arc<MirrorHost>>() {
            mirrors.set_strips(strips);
        }
    }

    /// Writes what is on the clock, so a long timer survives a restart.
    fn save_runs(&self) {
        let saved = lock(&self.runner).saved(Instant::now(), now_ms());
        let written = serde_json::to_string(&saved)
            .map_err(anyhow::Error::from)
            .and_then(|text| Ok(fs::write(&self.runs_path, text)?));
        if let Err(error) = written {
            log::warn!("could not save running timers: {error:#}");
        }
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

    /// The player's hotkey press. With "press again to restart" on, a
    /// running timer starts over; otherwise it pauses or resumes.
    pub fn press_where(&self, matches: impl Fn(&str) -> bool) -> bool {
        let found = lock(&self.timers)
            .timers
            .iter()
            .find(|timer| timer.hotkey.as_deref().is_some_and(&matches))
            .map(|timer| (timer.id.clone(), timer.seconds));
        let Some((id, seconds)) = found else {
            return false;
        };
        let restart = self.companion.lock().settings.timers_restart;
        {
            let mut runner = lock(&self.runner);
            if restart {
                runner.restart(&id, seconds, Instant::now());
            } else {
                runner.toggle(&id, seconds, Instant::now());
            }
        }
        self.emit();
        self.save_runs();
        true
    }

    pub fn act(&self, action: TimerAction) -> Result<TimersView, String> {
        let result: Result<(), TimerError> = {
            let mut timers = lock(&self.timers);
            match action {
                TimerAction::Add { name, seconds, sound, hotkey, area } => {
                    timers.add(&name, seconds, sound).and_then(|id| {
                        timers.set_hotkey(&id, hotkey)?;
                        timers.edit(&id, TimerChange { area, ..Default::default() })
                    })
                }
                TimerAction::Edit { id, change } => {
                    let changed = change.seconds.is_some();
                    let edited = timers.edit(&id, change);
                    if edited.is_ok() && changed {
                        // A new duration starts from a clean clock.
                        lock(&self.runner).reset(&id);
                    }
                    edited
                }
                TimerAction::SetHotkey { id, hotkey } => timers.set_hotkey(&id, hotkey),
                TimerAction::Remove { id } => timers.remove(&id).map(|()| {
                    lock(&self.runner).forget(&id);
                }),
                TimerAction::Toggle { id } => match timers.get(&id).map(|timer| timer.seconds) {
                    Some(seconds) => {
                        lock(&self.runner).toggle(&id, seconds, Instant::now());
                        Ok(())
                    }
                    None => Err(TimerError::NotFound),
                },
                TimerAction::Reset { id } => {
                    lock(&self.runner).reset(&id);
                    Ok(())
                }
                TimerAction::Preview { sound } => {
                    let volume = self.companion.lock().settings.timers_volume;
                    ring(sound, "O timer", volume.max(30));
                    Ok(())
                }
                TimerAction::Settings { volume, restart, numbers_only, position } => {
                    {
                        let mut inner = self.companion.lock();
                        if let Some(volume) = volume {
                            inner.settings.timers_volume = volume.min(100);
                        }
                        if let Some(restart) = restart {
                            inner.settings.timers_restart = restart;
                        }
                        if let Some(numbers_only) = numbers_only {
                            inner.settings.timers_numbers_only = numbers_only;
                        }
                        if let Some(at) = position {
                            inner.settings.timers_position = Some((at.x, at.y));
                        }
                    }
                    if let (Some(at), Some(window)) =
                        (position, self.handle.get_webview_window(OVERLAY))
                    {
                        let _ = window.set_position(PhysicalPosition::new(at.x, at.y));
                    }
                    self.companion.save_settings();
                    Ok(())
                }
            }
        };
        result.map_err(|error| error.to_string())?;
        self.save();
        self.keep_overlay();
        self.emit();
        self.save_runs();
        Ok(self.view())
    }

    /// Advances the clock, warns and plays the sound of each timer that
    /// reached zero.
    fn tick(&self, beat: bool) {
        let now = Instant::now();
        let timers = lock(&self.timers).clone();
        let (warned, finished, active, was_active) = {
            let mut runner = lock(&self.runner);
            let was_active = runner.active();
            let warned =
                runner.warnings(now, |id| timers.get(id).map_or(0, |timer| timer.warn));
            let finished = runner.tick(now);
            for id in &finished {
                // The player asked for it to repeat, and stops it by hand.
                if let Some(timer) = timers.get(id).filter(|timer| timer.repeat) {
                    runner.restart(id, timer.seconds, now);
                }
            }
            (warned, finished, runner.active(), was_active)
        };
        if beat {
            self.keep_overlay();
        }
        // The last emit, when the final one leaves the screen, also counts.
        if (active && beat) || !finished.is_empty() || (was_active && !active) {
            self.emit();
        }
        let volume = self.companion.lock().settings.timers_volume;
        if !warned.is_empty() {
            sound::play(Cue::Warning, volume);
        }
        for timer in finished.iter().filter_map(|id| timers.get(id)) {
            ring(timer.sound, &timer.name, volume);
            let _ = self.handle.emit(
                "timer-finished",
                Finished { id: timer.id.clone(), name: timer.name.clone() },
            );
        }
        if !finished.is_empty() {
            self.save_runs();
        }
    }
}

/// The sound at zero: one of ours, or Windows saying which timer it was.
fn ring(sound: Sound, name: &str, volume: u8) {
    if sound == Sound::Voice {
        sound::say(format!("{name} acabou"), volume);
    } else {
        sound::play(Cue::Timer(sound), volume);
    }
}

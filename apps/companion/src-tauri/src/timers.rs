//! Timers: the countdown clock and the finish sound.
//!
//! The rules (limits, what start/pause/reset do) are in `core::timers`. This
//! file only ticks the clock, plays the sound and emits events. Timers open
//! no window: the countdown shows in the main window and the sound is played
//! by Windows. A timer starts only from the player's action: a button or a
//! global hotkey. Covered by manual UAT, like `runtime.rs` (`WINDOWS-UAT.md`).

use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tibiarise_companion_core::sound::{self, Cue};
use tibiarise_companion_core::timers::{Run, Runner, Sound, Timer, TimerError, Timers};

use crate::runtime::Companion;

const TICK: Duration = Duration::from_millis(250);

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
    /// Plays a sound once so the player can pick one.
    Preview { sound: Sound },
    Settings { volume: Option<u8>, restart: Option<bool> },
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
    timers: Mutex<Timers>,
    runner: Mutex<Runner>,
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
            runner: Mutex::new(Runner::default()),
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
        let (volume, restart) = {
            let inner = self.companion.lock();
            (inner.settings.timers_volume, inner.settings.timers_restart)
        };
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
                        Some(Run::Done) => "done",
                    };
                    TimerRow { timer, state, remaining_ms }
                })
                .collect(),
            volume,
            restart,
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
        true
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
                    sound::play(Cue::Timer(sound), volume.max(30));
                    Ok(())
                }
                TimerAction::Settings { volume, restart } => {
                    {
                        let mut inner = self.companion.lock();
                        if let Some(volume) = volume {
                            inner.settings.timers_volume = volume.min(100);
                        }
                        if let Some(restart) = restart {
                            inner.settings.timers_restart = restart;
                        }
                    }
                    self.companion.save_settings();
                    Ok(())
                }
            }
        };
        result.map_err(|error| error.to_string())?;
        self.save();
        self.emit();
        Ok(self.view())
    }

    /// Advances the clock and plays the sound of each timer that reached
    /// zero.
    fn tick(&self) {
        let (finished, active) = {
            let mut runner = lock(&self.runner);
            let finished = runner.tick(Instant::now());
            (finished, runner.active())
        };
        if active || !finished.is_empty() {
            self.emit();
        }
        let volume = self.companion.lock().settings.timers_volume;
        for id in finished {
            let timer = lock(&self.timers).get(&id).cloned();
            if let Some(timer) = timer {
                sound::play(Cue::Timer(timer.sound), volume);
                let _ = self
                    .handle
                    .emit("timer-finished", Finished { id: timer.id, name: timer.name });
            }
        }
    }
}

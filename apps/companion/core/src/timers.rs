//! Timers: named countdowns the player starts by hand.
//!
//! A timer starts, pauses or resets only from the player's own action (a
//! button or a global hotkey). Nothing in the game starts one, and nothing
//! here looks at the screen.

use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

pub const MAX_TIMERS: usize = 20;
pub const MAX_NAME: usize = 40;
/// One day.
pub const MAX_SECONDS: u32 = 24 * 60 * 60;

/// The sounds that come with the app, played in the overlay.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Sound {
    #[default]
    Bell,
    Double,
    Low,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Timer {
    pub id: String,
    pub name: String,
    pub seconds: u32,
    pub sound: Sound,
    /// A global hotkey such as "Ctrl+1": starts, pauses or resumes it.
    pub hotkey: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Timers {
    pub timers: Vec<Timer>,
    next_id: u64,
}

impl Default for Timers {
    fn default() -> Self {
        Self {
            timers: Vec::new(),
            next_id: 1,
        }
    }
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum TimerError {
    #[error("Dê um nome com até {MAX_NAME} letras.")]
    BadName,
    #[error("A duração deve ficar entre 1 segundo e 24 horas.")]
    BadDuration,
    #[error("Você pode ter até {MAX_TIMERS} timers.")]
    TooMany,
    #[error("Esse timer não existe mais.")]
    NotFound,
}

fn clean_name(name: &str) -> Result<String, TimerError> {
    let name = name.trim();
    if name.is_empty() || name.chars().count() > MAX_NAME {
        return Err(TimerError::BadName);
    }
    Ok(name.to_string())
}

fn check_seconds(seconds: u32) -> Result<(), TimerError> {
    if (1..=MAX_SECONDS).contains(&seconds) {
        Ok(())
    } else {
        Err(TimerError::BadDuration)
    }
}

impl Timers {
    pub fn add(&mut self, name: &str, seconds: u32, sound: Sound) -> Result<String, TimerError> {
        let name = clean_name(name)?;
        check_seconds(seconds)?;
        if self.timers.len() >= MAX_TIMERS {
            return Err(TimerError::TooMany);
        }
        let id = format!("t{}", self.next_id);
        self.next_id += 1;
        self.timers.push(Timer {
            id: id.clone(),
            name,
            seconds,
            sound,
            hotkey: None,
        });
        Ok(id)
    }

    fn get_mut(&mut self, id: &str) -> Result<&mut Timer, TimerError> {
        self.timers
            .iter_mut()
            .find(|timer| timer.id == id)
            .ok_or(TimerError::NotFound)
    }

    pub fn get(&self, id: &str) -> Option<&Timer> {
        self.timers.iter().find(|timer| timer.id == id)
    }

    pub fn edit(
        &mut self,
        id: &str,
        name: Option<&str>,
        seconds: Option<u32>,
        sound: Option<Sound>,
    ) -> Result<(), TimerError> {
        let name = name.map(clean_name).transpose()?;
        if let Some(seconds) = seconds {
            check_seconds(seconds)?;
        }
        let timer = self.get_mut(id)?;
        if let Some(name) = name {
            timer.name = name;
        }
        if let Some(seconds) = seconds {
            timer.seconds = seconds;
        }
        if let Some(sound) = sound {
            timer.sound = sound;
        }
        Ok(())
    }

    pub fn set_hotkey(&mut self, id: &str, hotkey: Option<String>) -> Result<(), TimerError> {
        let hotkey = hotkey
            .map(|key| key.trim().to_string())
            .filter(|key| !key.is_empty());
        self.get_mut(id)?.hotkey = hotkey;
        Ok(())
    }

    pub fn remove(&mut self, id: &str) -> Result<(), TimerError> {
        let before = self.timers.len();
        self.timers.retain(|timer| timer.id != id);
        if self.timers.len() == before {
            return Err(TimerError::NotFound);
        }
        Ok(())
    }

    /// A missing or broken file gives no timers, never an error.
    pub fn load(path: &Path) -> Self {
        fs::read_to_string(path)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default()
    }

    pub fn save(&self, path: &Path) -> anyhow::Result<()> {
        if let Some(dir) = path.parent() {
            fs::create_dir_all(dir)?;
        }
        fs::write(path, serde_json::to_string_pretty(self)?)?;
        Ok(())
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Run {
    Running { ends_at: Instant },
    Paused { left: Duration },
    /// Reached zero; stays until reset or started again.
    Done,
}

/// Which timers are running. Time comes in as an argument, so it is tested
/// without waiting.
#[derive(Default)]
pub struct Runner {
    runs: HashMap<String, Run>,
}

impl Runner {
    /// The player's start / pause / resume action. A finished timer starts
    /// over.
    pub fn toggle(&mut self, id: &str, seconds: u32, now: Instant) {
        let full = Duration::from_secs(u64::from(seconds));
        let next = match self.runs.get(id) {
            None | Some(Run::Done) => Run::Running { ends_at: now + full },
            Some(Run::Running { ends_at }) => Run::Paused {
                left: ends_at.saturating_duration_since(now),
            },
            Some(Run::Paused { left }) => Run::Running { ends_at: now + *left },
        };
        self.runs.insert(id.to_string(), next);
    }

    /// Starts the timer from its full duration, whatever it was doing. The
    /// hotkey does this when the player prefers "press again to restart".
    pub fn restart(&mut self, id: &str, seconds: u32, now: Instant) {
        let ends_at = now + Duration::from_secs(u64::from(seconds));
        self.runs.insert(id.to_string(), Run::Running { ends_at });
    }

    pub fn reset(&mut self, id: &str) {
        self.runs.remove(id);
    }

    pub fn forget(&mut self, id: &str) {
        self.reset(id);
    }

    pub fn get(&self, id: &str) -> Option<Run> {
        self.runs.get(id).copied()
    }

    /// Moves timers that reached zero to Done and returns their ids, once.
    pub fn tick(&mut self, now: Instant) -> Vec<String> {
        let mut finished = Vec::new();
        for (id, run) in &mut self.runs {
            if let Run::Running { ends_at } = run {
                if *ends_at <= now {
                    *run = Run::Done;
                    finished.push(id.clone());
                }
            }
        }
        finished.sort();
        finished
    }

    /// How long is left, for a running or paused timer.
    pub fn remaining(&self, id: &str, now: Instant) -> Option<Duration> {
        match self.runs.get(id)? {
            Run::Running { ends_at } => Some(ends_at.saturating_duration_since(now)),
            Run::Paused { left } => Some(*left),
            Run::Done => None,
        }
    }

    pub fn active(&self) -> bool {
        self.runs.values().any(|run| !matches!(run, Run::Done))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn restart_always_runs_from_the_full_duration() {
        let mut runner = Runner::default();
        let t0 = Instant::now();
        runner.toggle("a", 60, t0);
        runner.restart("a", 60, t0 + Duration::from_secs(20));
        assert_eq!(
            runner.remaining("a", t0 + Duration::from_secs(20)),
            Some(Duration::from_secs(60))
        );
        runner.toggle("a", 60, t0 + Duration::from_secs(30));
        runner.restart("a", 60, t0 + Duration::from_secs(40));
        assert!(matches!(runner.get("a"), Some(Run::Running { .. })));
    }

    const S: Duration = Duration::from_secs(1);

    #[test]
    fn a_timer_needs_a_name_and_a_duration_inside_the_limits() {
        let mut timers = Timers::default();
        assert_eq!(timers.add("  ", 10, Sound::Bell), Err(TimerError::BadName));
        assert_eq!(
            timers.add(&"n".repeat(MAX_NAME + 1), 10, Sound::Bell),
            Err(TimerError::BadName)
        );
        assert_eq!(timers.add("Utito", 0, Sound::Bell), Err(TimerError::BadDuration));
        assert_eq!(
            timers.add("Utito", MAX_SECONDS + 1, Sound::Bell),
            Err(TimerError::BadDuration)
        );
        assert!(timers.timers.is_empty());
        let id = timers.add(" Utito Tempo ", 10, Sound::Double).unwrap();
        assert_eq!(timers.get(&id).unwrap().name, "Utito Tempo");
    }

    #[test]
    fn at_most_twenty_timers() {
        let mut timers = Timers::default();
        for n in 0..MAX_TIMERS {
            timers.add(&format!("t{n}"), 5, Sound::Bell).unwrap();
        }
        assert_eq!(timers.add("extra", 5, Sound::Bell), Err(TimerError::TooMany));
    }

    #[test]
    fn editing_changes_only_what_is_given_and_hotkeys_clear() {
        let mut timers = Timers::default();
        let id = timers.add("Utito", 10, Sound::Bell).unwrap();
        timers.edit(&id, Some("Utamo"), None, Some(Sound::Low)).unwrap();
        timers.set_hotkey(&id, Some(" Ctrl+1 ".into())).unwrap();
        let timer = timers.get(&id).unwrap().clone();
        assert_eq!((timer.name.as_str(), timer.seconds, timer.sound), ("Utamo", 10, Sound::Low));
        assert_eq!(timer.hotkey.as_deref(), Some("Ctrl+1"));
        timers.set_hotkey(&id, Some("  ".into())).unwrap();
        assert_eq!(timers.get(&id).unwrap().hotkey, None);
        assert_eq!(
            timers.edit(&id, None, Some(0), None),
            Err(TimerError::BadDuration)
        );
        assert_eq!(timers.edit("nope", None, None, None), Err(TimerError::NotFound));
        timers.remove(&id).unwrap();
        assert_eq!(timers.remove(&id), Err(TimerError::NotFound));
    }

    #[test]
    fn timers_survive_a_save_and_a_broken_file_gives_none() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("timers.json");
        assert!(Timers::load(&path).timers.is_empty());
        let mut timers = Timers::default();
        let id = timers.add("Prey", 7200, Sound::Low).unwrap();
        timers.save(&path).unwrap();
        let mut back = Timers::load(&path);
        assert_eq!(back, timers);
        // Ids keep counting after a reload.
        assert_ne!(back.add("Outro", 5, Sound::Bell).unwrap(), id);
        fs::write(&path, "{").unwrap();
        assert!(Timers::load(&path).timers.is_empty());
    }

    #[test]
    fn start_pause_resume_keeps_the_time_left() {
        let mut runner = Runner::default();
        let t0 = Instant::now();
        runner.toggle("a", 10, t0);
        assert_eq!(runner.remaining("a", t0 + 3 * S), Some(7 * S));
        runner.toggle("a", 10, t0 + 4 * S);
        assert_eq!(runner.get("a"), Some(Run::Paused { left: 6 * S }));
        // Time passes while paused: nothing is lost or gained.
        assert_eq!(runner.remaining("a", t0 + 60 * S), Some(6 * S));
        runner.toggle("a", 10, t0 + 60 * S);
        assert_eq!(runner.remaining("a", t0 + 62 * S), Some(4 * S));
    }

    #[test]
    fn reaching_zero_is_reported_once_and_pressing_again_starts_over() {
        let mut runner = Runner::default();
        let t0 = Instant::now();
        runner.toggle("a", 10, t0);
        assert!(runner.tick(t0 + 9 * S).is_empty());
        assert_eq!(runner.tick(t0 + 10 * S), vec!["a".to_string()]);
        assert!(runner.tick(t0 + 11 * S).is_empty());
        assert_eq!(runner.get("a"), Some(Run::Done));
        assert_eq!(runner.remaining("a", t0 + 11 * S), None);
        runner.toggle("a", 10, t0 + 12 * S);
        assert_eq!(runner.remaining("a", t0 + 12 * S), Some(10 * S));
    }

    #[test]
    fn reset_stops_a_timer_and_activity_is_reported() {
        let mut runner = Runner::default();
        let t0 = Instant::now();
        assert!(!runner.active());
        runner.toggle("a", 10, t0);
        runner.toggle("b", 5, t0);
        assert!(runner.active());
        runner.reset("a");
        assert_eq!(runner.get("a"), None);
        assert_eq!(runner.tick(t0 + 6 * S), vec!["b".to_string()]);
        assert!(!runner.active());
    }

    #[test]
    fn only_a_player_action_starts_a_timer() {
        // The runner has no input but toggle(): a tick never starts anything.
        let mut runner = Runner::default();
        let t0 = Instant::now();
        assert!(runner.tick(t0 + 100 * S).is_empty());
        assert!(!runner.active());
    }
}

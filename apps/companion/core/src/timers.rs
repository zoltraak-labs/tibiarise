//! Timers: named countdowns the player starts by hand.
//!
//! A timer starts, pauses or resets only from the player's own action (a
//! button or a global hotkey). Nothing in the game starts one, and nothing
//! here looks at the screen.

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

pub const MAX_TIMERS: usize = 20;
pub const MAX_NAME: usize = 40;
/// One day.
pub const MAX_SECONDS: u32 = 24 * 60 * 60;
/// The longest warning before the end.
pub const MAX_WARN: u32 = 60;
/// How long a finished timer stays on screen.
pub const DONE_SHOWS: Duration = Duration::from_secs(4);

/// The sounds that come with the app, played in the overlay.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Sound {
    #[default]
    Bell,
    Double,
    Low,
    /// Windows says the timer's name.
    Voice,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Timer {
    pub id: String,
    pub name: String,
    pub seconds: u32,
    pub sound: Sound,
    /// A global hotkey such as "Ctrl+1" or "5": starts, pauses or resumes it.
    pub hotkey: Option<String>,
    /// Seconds before the end to give a short warning. 0: none.
    #[serde(default)]
    pub warn: u32,
    /// Starts over at zero until the player stops it.
    #[serde(default)]
    pub repeat: bool,
    /// The mirror this timer counts under. None, or a mirror that is not on
    /// screen: it shows in the list over the game.
    #[serde(default)]
    pub area: Option<String>,
}

/// What to change in a timer; `None` keeps what it has.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct TimerChange {
    pub name: Option<String>,
    pub seconds: Option<u32>,
    pub sound: Option<Sound>,
    pub warn: Option<u32>,
    pub repeat: Option<bool>,
    /// An empty text takes the timer off its mirror.
    pub area: Option<String>,
}

/// The warning a new timer starts with: none when it would come at once.
pub fn default_warn(seconds: u32) -> u32 {
    if seconds > 5 {
        3
    } else {
        0
    }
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
            warn: default_warn(seconds),
            repeat: false,
            area: None,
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

    /// Changes what is given. A mirror carries one timer, so joining one
    /// takes the mirror from the timer that had it.
    pub fn edit(&mut self, id: &str, change: TimerChange) -> Result<(), TimerError> {
        let name = change.name.as_deref().map(clean_name).transpose()?;
        if let Some(seconds) = change.seconds {
            check_seconds(seconds)?;
        }
        self.get(id).ok_or(TimerError::NotFound)?;
        let area = change.area.map(|area| Some(area).filter(|area| !area.is_empty()));
        if let Some(Some(area)) = &area {
            for timer in &mut self.timers {
                if timer.area.as_ref() == Some(area) {
                    timer.area = None;
                }
            }
        }
        let timer = self.get_mut(id)?;
        if let Some(name) = name {
            timer.name = name;
        }
        if let Some(seconds) = change.seconds {
            timer.seconds = seconds;
        }
        if let Some(sound) = change.sound {
            timer.sound = sound;
        }
        if let Some(warn) = change.warn {
            timer.warn = warn.min(MAX_WARN);
        }
        if let Some(repeat) = change.repeat {
            timer.repeat = repeat;
        }
        if let Some(area) = area {
            timer.area = area;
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
    /// Reached zero; stays on screen for `DONE_SHOWS`, then stops.
    Done { at: Instant },
}

/// A run as it is kept on disk, so a long timer (a boss) survives closing
/// the app. Times are milliseconds since the Unix epoch.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "state", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum SavedRun {
    Running { ends_at_ms: u64 },
    Paused { left_ms: u64 },
}

/// Which timers are running. Time comes in as an argument, so it is tested
/// without waiting.
#[derive(Default)]
pub struct Runner {
    runs: HashMap<String, Run>,
    warned: HashSet<String>,
}

impl Runner {
    /// The player's start / pause / resume action. A finished timer starts
    /// over.
    pub fn toggle(&mut self, id: &str, seconds: u32, now: Instant) {
        let full = Duration::from_secs(u64::from(seconds));
        let next = match self.runs.get(id) {
            None | Some(Run::Done { .. }) => Run::Running { ends_at: now + full },
            Some(Run::Running { ends_at }) => Run::Paused {
                left: ends_at.saturating_duration_since(now),
            },
            Some(Run::Paused { left }) => Run::Running { ends_at: now + *left },
        };
        if matches!(self.runs.get(id), None | Some(Run::Done { .. })) {
            self.warned.remove(id);
        }
        self.runs.insert(id.to_string(), next);
    }

    /// Starts the timer from its full duration, whatever it was doing. The
    /// hotkey does this when the player prefers "press again to restart".
    pub fn restart(&mut self, id: &str, seconds: u32, now: Instant) {
        let ends_at = now + Duration::from_secs(u64::from(seconds));
        self.warned.remove(id);
        self.runs.insert(id.to_string(), Run::Running { ends_at });
    }

    pub fn reset(&mut self, id: &str) {
        self.warned.remove(id);
        self.runs.remove(id);
    }

    pub fn forget(&mut self, id: &str) {
        self.reset(id);
    }

    pub fn get(&self, id: &str) -> Option<Run> {
        self.runs.get(id).copied()
    }

    /// The timers that just got within their warning time, once per run.
    /// `warn` gives the seconds of each one; 0 means no warning.
    pub fn warnings(&mut self, now: Instant, warn: impl Fn(&str) -> u32) -> Vec<String> {
        let mut due = Vec::new();
        for (id, run) in &self.runs {
            let Run::Running { ends_at } = run else { continue };
            let within = Duration::from_secs(u64::from(warn(id)));
            let left = ends_at.saturating_duration_since(now);
            if !left.is_zero() && left <= within && !self.warned.contains(id) {
                due.push(id.clone());
            }
        }
        self.warned.extend(due.iter().cloned());
        due.sort();
        due
    }

    /// What to keep on disk: everything that has not finished.
    pub fn saved(&self, now: Instant, now_ms: u64) -> HashMap<String, SavedRun> {
        self.runs
            .iter()
            .filter_map(|(id, run)| {
                let saved = match run {
                    Run::Running { ends_at } => SavedRun::Running {
                        ends_at_ms: now_ms
                            + ends_at.saturating_duration_since(now).as_millis() as u64,
                    },
                    Run::Paused { left } => SavedRun::Paused { left_ms: left.as_millis() as u64 },
                    Run::Done { .. } => return None,
                };
                Some((id.clone(), saved))
            })
            .collect()
    }

    /// Picks up the runs of the last session. One that ended while the app
    /// was closed is dropped in silence.
    pub fn restored(saved: HashMap<String, SavedRun>, now: Instant, now_ms: u64) -> Self {
        let longest = u64::from(MAX_SECONDS) * 1000;
        let runs = saved
            .into_iter()
            .filter_map(|(id, saved)| {
                let left = match saved {
                    SavedRun::Running { ends_at_ms } => ends_at_ms.saturating_sub(now_ms),
                    SavedRun::Paused { left_ms } => left_ms,
                };
                // Zero ended already; more than a day is a broken clock.
                if left == 0 || left > longest {
                    return None;
                }
                let left = Duration::from_millis(left);
                let run = match saved {
                    SavedRun::Running { .. } => Run::Running { ends_at: now + left },
                    SavedRun::Paused { .. } => Run::Paused { left },
                };
                Some((id, run))
            })
            .collect();
        Self { runs, warned: HashSet::new() }
    }

    /// Moves timers that reached zero to Done and returns their ids, once.
    /// Finished ones that were on screen long enough stop.
    pub fn tick(&mut self, now: Instant) -> Vec<String> {
        self.runs.retain(|_, run| {
            !matches!(run, Run::Done { at } if now.saturating_duration_since(*at) >= DONE_SHOWS)
        });
        let mut finished = Vec::new();
        for (id, run) in &mut self.runs {
            if let Run::Running { ends_at } = run {
                if *ends_at <= now {
                    *run = Run::Done { at: now };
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
            Run::Done { .. } => None,
        }
    }

    /// Whether anything is on the clock or still shown as finished.
    pub fn active(&self) -> bool {
        !self.runs.is_empty()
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
        let change = TimerChange {
            name: Some("Utamo".into()),
            sound: Some(Sound::Low),
            warn: Some(5),
            ..Default::default()
        };
        timers.edit(&id, change).unwrap();
        timers.set_hotkey(&id, Some(" Ctrl+1 ".into())).unwrap();
        let timer = timers.get(&id).unwrap().clone();
        assert_eq!((timer.name.as_str(), timer.seconds, timer.sound), ("Utamo", 10, Sound::Low));
        assert_eq!(timer.hotkey.as_deref(), Some("Ctrl+1"));
        timers.set_hotkey(&id, Some("  ".into())).unwrap();
        assert_eq!(timers.get(&id).unwrap().hotkey, None);
        assert_eq!(
            timers.edit(&id, TimerChange { seconds: Some(0), ..Default::default() }),
            Err(TimerError::BadDuration)
        );
        assert_eq!(timers.get(&id).unwrap().warn, 5);
        assert_eq!(timers.edit("nope", TimerChange::default()), Err(TimerError::NotFound));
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
        assert_eq!(runner.get("a"), Some(Run::Done { at: t0 + 10 * S }));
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
        // Still shown as finished, then it stops by itself.
        assert!(runner.active());
        assert!(runner.tick(t0 + 6 * S + DONE_SHOWS).is_empty());
        assert!(!runner.active());
    }

    #[test]
    fn a_warning_comes_once_per_run_and_not_while_paused() {
        let mut runner = Runner::default();
        let t0 = Instant::now();
        let warn = |_: &str| 3;
        runner.toggle("a", 10, t0);
        assert!(runner.warnings(t0 + 6 * S, warn).is_empty());
        assert_eq!(runner.warnings(t0 + 7 * S, warn), vec!["a".to_string()]);
        assert!(runner.warnings(t0 + 8 * S, warn).is_empty());
        // Pausing and resuming is the same run.
        runner.toggle("a", 10, t0 + 8 * S);
        assert!(runner.warnings(t0 + 8 * S, warn).is_empty());
        runner.toggle("a", 10, t0 + 20 * S);
        assert!(runner.warnings(t0 + 20 * S, warn).is_empty());
        runner.restart("a", 10, t0 + 21 * S);
        assert_eq!(runner.warnings(t0 + 29 * S, warn), vec!["a".to_string()]);
        runner.restart("a", 10, t0 + 30 * S);
        assert!(runner.warnings(t0 + 39 * S, |_| 0).is_empty());
    }

    #[test]
    fn a_long_timer_survives_closing_the_app() {
        let mut runner = Runner::default();
        let t0 = Instant::now();
        runner.toggle("boss", 72_000, t0);
        runner.toggle("short", 10, t0);
        runner.toggle("paused", 60, t0);
        runner.toggle("paused", 60, t0 + 20 * S);
        let saved = runner.saved(t0 + 20 * S, 1_000_000);
        let json = serde_json::to_string(&saved).unwrap();
        let back: HashMap<String, SavedRun> = serde_json::from_str(&json).unwrap();
        // An hour later, in another session with its own Instant.
        let t1 = Instant::now();
        let restored = Runner::restored(back, t1, 1_000_000 + 3_600_000);
        assert_eq!(restored.remaining("boss", t1), Some((72_000 - 20 - 3_600) * S));
        assert_eq!(restored.remaining("paused", t1), Some(40 * S));
        assert_eq!(restored.get("short"), None);
    }

    #[test]
    fn a_mirror_carries_one_timer() {
        let mut timers = Timers::default();
        let a = timers.add("Utito", 10, Sound::Bell).unwrap();
        let b = timers.add("Utamo", 5, Sound::Voice).unwrap();
        let on = |area: &str| TimerChange { area: Some(area.into()), ..Default::default() };
        timers.edit(&a, on("m1")).unwrap();
        timers.edit(&b, on("m1")).unwrap();
        assert_eq!(timers.get(&a).unwrap().area, None);
        assert_eq!(timers.get(&b).unwrap().area.as_deref(), Some("m1"));
        timers.edit(&b, on("")).unwrap();
        assert_eq!(timers.get(&b).unwrap().area, None);
        // A warning that would come at once is off by default.
        assert_eq!((timers.get(&a).unwrap().warn, timers.get(&b).unwrap().warn), (3, 0));
    }

    #[test]
    fn timers_saved_by_an_older_version_still_load() {
        let json = r#"{"id":"t1","name":"Prey","seconds":60,"sound":"bell","hotkey":null}"#;
        let timer: Timer = serde_json::from_str(json).unwrap();
        assert_eq!((timer.warn, timer.repeat, timer.area), (0, false, None));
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

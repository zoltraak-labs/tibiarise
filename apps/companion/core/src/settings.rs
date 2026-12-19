//! The app's own preferences, stored as JSON in its data folder.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::filename::EventType;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    /// Overrides the client's default screenshots folder.
    pub screenshots_dir: Option<PathBuf>,
    pub clipboard_enabled: bool,
    pub paused: bool,
    /// Set once the history import was offered, whatever the answer.
    pub backfill_offered: bool,
    /// Set once start-with-Windows was turned on for the first run. The
    /// player can turn it off, and it is never turned back on.
    pub autostart_initialized: bool,
    pub last_party_id: Option<String>,
    /// The character a solo hunt was last saved to.
    pub last_character: Option<String>,
    /// The hunt name the popup fills in for party sessions until the player
    /// changes it, set when they mark it as the preferred one.
    pub preferred_party_hunt_name: Option<String>,
    /// The same for solo sessions.
    pub preferred_solo_hunt_name: Option<String>,
    /// Only changed for development against a local server.
    pub server_url: Option<String>,
    /// Global hotkey for Snap. Empty turns it off.
    pub snap_hotkey: String,
    /// Global hotkey that hides or shows every mirror. Empty turns it off.
    pub mirrors_hotkey: String,
    /// Global hotkey that opens and closes the mirror editor. Empty turns it
    /// off.
    pub editor_hotkey: String,
    /// Global hotkey for Snap with a drawn area. Empty turns it off.
    pub snap_region_hotkey: String,
    /// Party Live: tell the party this player is connected.
    pub live_share: bool,
    /// The party whose members the overlay shows. None: no overlay.
    pub live_party_id: Option<String>,
    /// Play a sound when someone drops.
    pub live_alert: bool,
    /// 0 to 100.
    pub live_volume: u8,
    /// Seconds a member stays offline before the alert.
    pub live_grace_secs: u32,
    /// Overlay opacity, 30 to 100.
    pub live_opacity: u8,
    /// The overlay ignores moves.
    pub live_locked: bool,
    pub live_position: Option<(i32, i32)>,
    /// Show the party list in a small window over the game.
    pub live_overlay: bool,
    /// Where the list of running timers sits over the game.
    pub timers_position: Option<(i32, i32)>,
    /// The list shows only the name and the time, with no bar.
    pub timers_numbers_only: bool,
    /// 0 to 100.
    pub timers_volume: u8,
    /// Pressing a running timer's hotkey starts it over instead of pausing.
    pub timers_restart: bool,
    /// Mirrors and the party overlay only show while Tibia (or the
    /// companion) is the window in front.
    pub overlays_follow_tibia: bool,
    /// "Mostrar o pet": the tray icon is the pet and it gets notifications.
    /// Off, the tray shows the brand mark and nothing pops up.
    pub show_pet: bool,
    /// Screenshot events the app skips: never read, queued or sent.
    pub ignored_events: Vec<EventType>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            screenshots_dir: None,
            clipboard_enabled: true,
            paused: false,
            backfill_offered: false,
            autostart_initialized: false,
            last_party_id: None,
            last_character: None,
            preferred_party_hunt_name: None,
            preferred_solo_hunt_name: None,
            server_url: None,
            snap_hotkey: "Ctrl+Shift+S".into(),
            mirrors_hotkey: "Ctrl+Shift+H".into(),
            editor_hotkey: "Ctrl+Shift+E".into(),
            snap_region_hotkey: "Ctrl+Shift+D".into(),
            live_share: true,
            live_party_id: None,
            live_alert: true,
            live_volume: 70,
            live_grace_secs: 3,
            live_opacity: 92,
            live_locked: false,
            live_position: None,
            live_overlay: true,
            timers_position: None,
            timers_numbers_only: false,
            timers_volume: 80,
            timers_restart: true,
            overlays_follow_tibia: true,
            show_pet: true,
            ignored_events: Vec::new(),
        }
    }
}

/// The hunt name to keep as the preferred one after a save: the trimmed name
/// when the player marked it, nothing (so the choice is forgotten) otherwise.
pub fn preferred_hunt_name(name: Option<&str>, preferred: bool) -> Option<String> {
    name.map(str::trim)
        .filter(|name| preferred && !name.is_empty())
        .map(str::to_string)
}

impl Settings {
    pub fn load(path: &Path) -> Self {
        fs::read_to_string(path)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default()
    }

    /// Autostart is on by default (opt-out): true only the first time, so a
    /// player who turned it off keeps it off. Save the settings after it.
    pub fn take_first_run_autostart(&mut self) -> bool {
        !std::mem::replace(&mut self.autostart_initialized, true)
    }

    /// The character the solo popup selects first: the last one saved to, if
    /// it is still verified, else the first one.
    pub fn default_character(&self, characters: &[String]) -> Option<String> {
        self.last_character
            .as_ref()
            .filter(|last| characters.contains(last))
            .or_else(|| characters.first())
            .cloned()
    }

    /// The party the party popup selects first, chosen the same way.
    pub fn default_party(&self, party_ids: &[String]) -> Option<String> {
        self.last_party_id
            .as_ref()
            .filter(|last| party_ids.contains(last))
            .or_else(|| party_ids.first())
            .cloned()
    }

    pub fn save(&self, path: &Path) -> anyhow::Result<()> {
        if let Some(dir) = path.parent() {
            fs::create_dir_all(dir)?;
        }
        fs::write(path, serde_json::to_string_pretty(self)?)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_or_broken_files_give_defaults() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(
            Settings::load(&dir.path().join("none.json")),
            Settings::default()
        );
        let broken = dir.path().join("broken.json");
        fs::write(&broken, "{").unwrap();
        assert_eq!(Settings::load(&broken), Settings::default());
    }

    #[test]
    fn settings_round_trip_and_unknown_fields_keep_defaults() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("settings.json");
        let settings = Settings {
            clipboard_enabled: false,
            last_party_id: Some("p1".into()),
            ..Default::default()
        };
        settings.save(&path).unwrap();
        assert_eq!(Settings::load(&path), settings);
        fs::write(&path, r#"{"paused":true}"#).unwrap();
        let partial = Settings::load(&path);
        assert!(partial.paused);
        assert!(partial.clipboard_enabled);
    }

    #[test]
    fn the_pet_shows_and_every_event_is_read_by_default() {
        let settings = Settings::default();
        assert!(settings.show_pet);
        assert!(settings.ignored_events.is_empty());
        let old: Settings = serde_json::from_str(r#"{"paused":true}"#).unwrap();
        assert!(old.show_pet);
        let some: Settings = serde_json::from_str(r#"{"ignoredEvents":["SKILL_UP"]}"#).unwrap();
        assert_eq!(some.ignored_events, vec![EventType::SkillUp]);
    }

    #[test]
    fn a_hunt_name_is_kept_only_when_marked_preferred() {
        assert_eq!(preferred_hunt_name(Some("  Thais Demons "), true).as_deref(), Some("Thais Demons"));
        assert_eq!(preferred_hunt_name(Some("Thais Demons"), false), None);
        assert_eq!(preferred_hunt_name(Some("   "), true), None);
        assert_eq!(preferred_hunt_name(None, true), None);
    }

    #[test]
    fn autostart_is_turned_on_only_on_the_first_run() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("settings.json");
        let mut settings = Settings::load(&file);
        assert!(settings.take_first_run_autostart());
        assert!(!settings.take_first_run_autostart());
        settings.save(&file).unwrap();
        assert!(!Settings::load(&file).take_first_run_autostart());
    }

    #[test]
    fn the_popup_selects_the_last_character_and_party_used() {
        let names = vec!["Gui".to_string(), "Local Knight".to_string()];
        let mut settings = Settings::default();
        assert_eq!(settings.default_character(&names).as_deref(), Some("Gui"));
        settings.last_character = Some("Local Knight".into());
        assert_eq!(settings.default_character(&names).as_deref(), Some("Local Knight"));
        // A character that is no longer verified is not offered.
        settings.last_character = Some("Sold Char".into());
        assert_eq!(settings.default_character(&names).as_deref(), Some("Gui"));
        assert_eq!(settings.default_character(&[]), None);

        let parties = vec!["p1".to_string(), "p2".to_string()];
        assert_eq!(settings.default_party(&parties).as_deref(), Some("p1"));
        settings.last_party_id = Some("p2".into());
        assert_eq!(settings.default_party(&parties).as_deref(), Some("p2"));
        settings.last_party_id = Some("left".into());
        assert_eq!(settings.default_party(&parties).as_deref(), Some("p1"));
    }
}

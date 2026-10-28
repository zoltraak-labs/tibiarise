//! The app's own preferences, stored as JSON in its data folder.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    /// Overrides the client's default screenshots folder.
    pub screenshots_dir: Option<PathBuf>,
    pub clipboard_enabled: bool,
    pub paused: bool,
    /// Set once the history import was offered, whatever the answer.
    pub backfill_offered: bool,
    pub last_party_id: Option<String>,
    /// Only changed for development against a local server.
    pub server_url: Option<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            screenshots_dir: None,
            clipboard_enabled: true,
            paused: false,
            backfill_offered: false,
            last_party_id: None,
            server_url: None,
        }
    }
}

impl Settings {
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
}

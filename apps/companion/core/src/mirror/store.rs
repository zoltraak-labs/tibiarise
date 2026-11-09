//! Saves the mirrors and presets as JSON in the app's data folder.

use std::fs;
use std::path::Path;

use super::model::Mirrors;

impl Mirrors {
    /// A missing or broken file gives an empty start, never an error: the
    /// player can always draw their areas again.
    pub fn load(path: &Path) -> Self {
        let mut mirrors: Self = fs::read_to_string(path)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default();
        mirrors.ensure_one_preset();
        mirrors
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
    use crate::mirror::model::Rect;

    #[test]
    fn missing_or_broken_files_start_with_one_empty_preset() {
        let dir = tempfile::tempdir().unwrap();
        let fresh = Mirrors::load(&dir.path().join("none.json"));
        assert_eq!(fresh.presets.len(), 1);
        let broken = dir.path().join("broken.json");
        fs::write(&broken, "{").unwrap();
        assert_eq!(Mirrors::load(&broken).presets.len(), 1);
    }

    #[test]
    fn what_was_saved_is_what_loads() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("mirrors.json");
        let mut mirrors = Mirrors::load(&path);
        let preset = mirrors.active.clone().unwrap();
        mirrors
            .add_area(&preset, "Colar", Rect { x: 1, y: 2, w: 36, h: 36 }, 2)
            .unwrap();
        mirrors.locked = true;
        mirrors.save(&path).unwrap();
        assert_eq!(Mirrors::load(&path), mirrors);
    }
}

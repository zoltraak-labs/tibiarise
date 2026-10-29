//! Watches the client's screenshots folder for new PNG files.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::mpsc::Sender;
use std::thread;
use std::time::Duration;

use notify::{EventKind, RecursiveMode};
use notify_debouncer_full::{new_debouncer, DebounceEventResult, Debouncer, RecommendedCache};

/// The client's default folder. Only Windows is supported for now.
pub fn default_screenshots_dir() -> Option<PathBuf> {
    if cfg!(windows) {
        std::env::var_os("LOCALAPPDATA")
            .map(|base| PathBuf::from(base).join("Tibia/packages/Tibia/screenshots"))
    } else {
        None
    }
}

pub type WatchHandle = Debouncer<notify::RecommendedWatcher, RecommendedCache>;

fn is_png(path: &Path) -> bool {
    path.extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("png"))
}

/// Starts watching `folder` (not its subfolders). Each new or rewritten PNG
/// is sent once it has stopped growing, so readers never see half a file.
pub fn watch(folder: &Path, tx: Sender<PathBuf>) -> notify::Result<WatchHandle> {
    let mut debouncer = new_debouncer(
        Duration::from_millis(500),
        None,
        move |result: DebounceEventResult| {
            let Ok(events) = result else { return };
            let mut seen = Vec::new();
            for event in events {
                if !matches!(event.kind, EventKind::Create(_) | EventKind::Modify(_)) {
                    continue;
                }
                for path in &event.paths {
                    if is_png(path) && !seen.contains(path) {
                        seen.push(path.clone());
                    }
                }
            }
            for path in seen {
                let tx = tx.clone();
                thread::spawn(move || {
                    if wait_until_stable(&path, 3, Duration::from_millis(200), 10) {
                        let _ = tx.send(path);
                    }
                });
            }
        },
    )?;
    debouncer.watch(folder, RecursiveMode::NonRecursive)?;
    Ok(debouncer)
}

/// True once the file's size stays the same for `checks` reads in a row and
/// it can be opened. Gives up after `max_rounds` changes.
pub fn wait_until_stable(path: &Path, checks: u32, interval: Duration, max_rounds: u32) -> bool {
    let mut last: Option<u64> = None;
    let mut stable = 0;
    let mut rounds = 0;
    while rounds < max_rounds * checks {
        rounds += 1;
        let size = fs::metadata(path).map(|meta| meta.len()).ok();
        match (size, last) {
            (Some(now), Some(before)) if now == before && now > 0 => {
                stable += 1;
                if stable + 1 >= checks {
                    return fs::File::open(path).is_ok();
                }
            }
            _ => stable = 0,
        }
        last = size;
        thread::sleep(interval);
    }
    false
}

/// Every screenshot already in the folder, for the one-time history import.
pub fn existing_screenshots(folder: &Path) -> Vec<PathBuf> {
    let Ok(entries) = fs::read_dir(folder) else {
        return Vec::new();
    };
    let mut paths: Vec<PathBuf> = entries
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| path.is_file() && is_png(path))
        .collect();
    paths.sort();
    paths
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use std::sync::mpsc;
    use std::time::Instant;

    #[test]
    fn a_new_png_is_reported_once() {
        let dir = tempfile::tempdir().unwrap();
        let (tx, rx) = mpsc::channel();
        let _handle = watch(dir.path(), tx).unwrap();
        thread::sleep(Duration::from_millis(300));

        let path = dir.path().join("2026-10-28_214310123_Gui_LevelUp.png");
        fs::write(&path, b"png bytes").unwrap();
        fs::write(dir.path().join("notes.txt"), b"ignored").unwrap();

        let got = rx.recv_timeout(Duration::from_secs(10)).unwrap();
        assert_eq!(got.file_name(), path.file_name());
        assert!(rx.recv_timeout(Duration::from_secs(2)).is_err());
    }

    #[test]
    fn a_file_still_being_written_waits_until_it_stops_growing() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("big.png");
        let writer_path = path.clone();
        let writer = thread::spawn(move || {
            let mut file = fs::File::create(&writer_path).unwrap();
            for _ in 0..5 {
                file.write_all(&[0u8; 1024]).unwrap();
                file.flush().unwrap();
                thread::sleep(Duration::from_millis(60));
            }
        });
        let started = Instant::now();
        assert!(wait_until_stable(&path, 3, Duration::from_millis(50), 20));
        // Measured when the watcher says "ready", before the writer is joined:
        // a reader at this point must already see the whole file.
        let size_when_ready = fs::metadata(&path).unwrap().len();
        let waited = started.elapsed();
        writer.join().unwrap();
        assert_eq!(size_when_ready, 5 * 1024);
        assert!(waited >= Duration::from_millis(250));
    }

    #[test]
    fn a_missing_file_is_never_stable() {
        let dir = tempfile::tempdir().unwrap();
        assert!(!wait_until_stable(
            &dir.path().join("nope.png"),
            3,
            Duration::from_millis(5),
            2
        ));
    }

    #[test]
    fn existing_screenshots_lists_only_pngs_in_order() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("b.png"), b"x").unwrap();
        fs::write(dir.path().join("a.PNG"), b"x").unwrap();
        fs::write(dir.path().join("c.txt"), b"x").unwrap();
        let names: Vec<_> = existing_screenshots(dir.path())
            .iter()
            .map(|p| p.file_name().unwrap().to_string_lossy().into_owned())
            .collect();
        assert_eq!(names, vec!["a.PNG", "b.png"]);
    }
}

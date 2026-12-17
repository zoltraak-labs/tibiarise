//! Snap: copy the screenshot the Tibia client just saved to the clipboard.
//!
//! The player takes the screenshot in Tibia as usual; Snap only picks up the
//! file the client wrote and puts the image on the clipboard. It never
//! captures the screen itself and keeps no copy.

use std::fs;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::{Duration, SystemTime};

/// How far before the hotkey press a screenshot still counts: players often
/// press the client's screenshot key a moment before ours.
pub const GRACE: Duration = Duration::from_secs(2);
pub const DEFAULT_WAIT: Duration = Duration::from_secs(3);
const POLL: Duration = Duration::from_millis(150);

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum SnapError {
    #[error("Escolha a pasta de screenshots do Tibia primeiro.")]
    NoFolder,
    #[error("Nenhum screenshot novo. Tire o screenshot no Tibia e aperte o atalho de novo.")]
    NothingNew,
    #[error("Não consegui abrir a imagem do screenshot.")]
    Unreadable,
    #[error("Não consegui copiar para a área de transferência.")]
    Clipboard,
}

/// The newest PNG in `folder` written at or after `since`.
pub fn newest_png_since(folder: &Path, since: SystemTime) -> Option<PathBuf> {
    fs::read_dir(folder)
        .ok()?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("png"))
        })
        .filter_map(|path| {
            let modified = fs::metadata(&path).ok()?.modified().ok()?;
            (modified >= since).then_some((modified, path))
        })
        .max_by_key(|(modified, _)| *modified)
        .map(|(_, path)| path)
}

/// Waits up to `wait` for a screenshot written since `pressed - GRACE`.
pub fn wait_for_screenshot(
    folder: &Path,
    pressed: SystemTime,
    wait: Duration,
) -> Result<PathBuf, SnapError> {
    let since = pressed.checked_sub(GRACE).unwrap_or(pressed);
    let mut waited = Duration::ZERO;
    loop {
        if let Some(path) = newest_png_since(folder, since) {
            return Ok(path);
        }
        if waited >= wait {
            return Err(SnapError::NothingNew);
        }
        thread::sleep(POLL);
        waited += POLL;
    }
}

/// The image as 8-bit RGBA, ready for the clipboard.
pub fn load_rgba(path: &Path) -> Result<(usize, usize, Vec<u8>), SnapError> {
    let image = image::open(path).map_err(|_| SnapError::Unreadable)?.to_rgba8();
    Ok((image.width() as usize, image.height() as usize, image.into_raw()))
}

/// A rectangle of the screenshot, in its own pixels.
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Region {
    pub x: u32,
    pub y: u32,
    pub w: u32,
    pub h: u32,
}

/// The part of `region` that lies inside an image of `width` x `height`, or
/// None when nothing usable is left.
pub fn clamp_region(region: Region, width: u32, height: u32) -> Option<Region> {
    let right = region.x.saturating_add(region.w).min(width);
    let bottom = region.y.saturating_add(region.h).min(height);
    (region.x < right && region.y < bottom).then(|| Region {
        x: region.x,
        y: region.y,
        w: right - region.x,
        h: bottom - region.y,
    })
}

/// Crops 8-bit RGBA bytes (`width` x `height`) to `region`.
pub fn crop_rgba(bytes: &[u8], width: u32, height: u32, region: Region) -> Option<(usize, usize, Vec<u8>)> {
    let region = clamp_region(region, width, height)?;
    let mut out = Vec::with_capacity((region.w * region.h * 4) as usize);
    for row in region.y..region.y + region.h {
        let start = ((row * width + region.x) * 4) as usize;
        out.extend_from_slice(bytes.get(start..start + (region.w * 4) as usize)?);
    }
    Some((region.w as usize, region.h as usize, out))
}

/// Puts RGBA bytes on the clipboard as an image.
pub fn copy_image(width: usize, height: usize, bytes: Vec<u8>) -> Result<(), SnapError> {
    arboard::Clipboard::new()
        .and_then(|mut board| {
            board.set_image(arboard::ImageData {
                width,
                height,
                bytes: bytes.into(),
            })
        })
        .map_err(|_| SnapError::Clipboard)
}

/// Copies only `region` of a saved screenshot.
pub fn copy_region(path: &Path, region: Region) -> Result<(), SnapError> {
    let (width, height, bytes) = load_rgba(path)?;
    let (w, h, cropped) =
        crop_rgba(&bytes, width as u32, height as u32, region).ok_or(SnapError::NothingNew)?;
    copy_image(w, h, cropped)
}

/// Presses Snap: waits for the client's screenshot and copies it.
pub fn snap(folder: Option<&Path>, pressed: SystemTime, wait: Duration) -> Result<PathBuf, SnapError> {
    let folder = folder.ok_or(SnapError::NoFolder)?;
    let path = wait_for_screenshot(folder, pressed, wait)?;
    let (width, height, bytes) = load_rgba(&path)?;
    copy_image(width, height, bytes)?;
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::File;

    fn png(folder: &Path, name: &str, age: Duration) -> PathBuf {
        let path = folder.join(name);
        image::RgbaImage::from_pixel(2, 3, image::Rgba([10, 20, 30, 255]))
            .save(&path)
            .unwrap();
        File::options()
            .write(true)
            .open(&path)
            .unwrap()
            .set_modified(SystemTime::now() - age)
            .unwrap();
        path
    }

    #[test]
    fn the_newest_png_since_the_press_wins_and_older_ones_are_ignored() {
        let dir = tempfile::tempdir().unwrap();
        png(dir.path(), "old.png", Duration::from_secs(600));
        let recent = png(dir.path(), "recent.png", Duration::from_secs(1));
        png(dir.path(), "recent-but-older.png", Duration::from_secs(2));
        fs::write(dir.path().join("note.txt"), "x").unwrap();
        let since = SystemTime::now() - Duration::from_secs(5);
        assert_eq!(newest_png_since(dir.path(), since), Some(recent));
    }

    #[test]
    fn nothing_new_is_reported_after_the_wait() {
        let dir = tempfile::tempdir().unwrap();
        png(dir.path(), "old.png", Duration::from_secs(600));
        let result = wait_for_screenshot(dir.path(), SystemTime::now(), Duration::from_millis(300));
        assert_eq!(result, Err(SnapError::NothingNew));
    }

    #[test]
    fn a_screenshot_saved_just_before_the_press_still_counts() {
        let dir = tempfile::tempdir().unwrap();
        let shot = png(dir.path(), "shot.png", Duration::from_secs(1));
        let found = wait_for_screenshot(dir.path(), SystemTime::now(), Duration::ZERO);
        assert_eq!(found, Ok(shot));
    }

    #[test]
    fn a_screenshot_that_arrives_during_the_wait_is_picked_up() {
        let dir = tempfile::tempdir().unwrap();
        let folder = dir.path().to_path_buf();
        let writer = thread::spawn({
            let folder = folder.clone();
            move || {
                thread::sleep(Duration::from_millis(400));
                png(&folder, "late.png", Duration::ZERO)
            }
        });
        let pressed = SystemTime::now();
        let found = wait_for_screenshot(&folder, pressed, Duration::from_secs(3)).unwrap();
        assert_eq!(found, writer.join().unwrap());
    }

    #[test]
    fn the_image_loads_as_rgba_and_a_broken_file_is_unreadable() {
        let dir = tempfile::tempdir().unwrap();
        let ok = png(dir.path(), "ok.png", Duration::ZERO);
        let (w, h, bytes) = load_rgba(&ok).unwrap();
        assert_eq!((w, h, bytes.len()), (2, 3, 2 * 3 * 4));
        assert_eq!(&bytes[..4], &[10, 20, 30, 255]);
        let bad = dir.path().join("bad.png");
        fs::write(&bad, "not a png").unwrap();
        assert_eq!(load_rgba(&bad), Err(SnapError::Unreadable));
    }

    #[test]
    fn a_region_is_clamped_to_the_image_or_dropped() {
        let inside = Region { x: 1, y: 1, w: 2, h: 2 };
        assert_eq!(clamp_region(inside, 10, 10), Some(inside));
        let over = Region { x: 8, y: 9, w: 5, h: 5 };
        assert_eq!(clamp_region(over, 10, 10), Some(Region { x: 8, y: 9, w: 2, h: 1 }));
        assert_eq!(clamp_region(Region { x: 10, y: 0, w: 4, h: 4 }, 10, 10), None);
        assert_eq!(clamp_region(Region { x: 0, y: 0, w: 0, h: 4 }, 10, 10), None);
    }

    #[test]
    fn cropping_keeps_exactly_the_chosen_pixels() {
        // A 4x3 image whose pixel at (x, y) has red = y * 4 + x.
        let mut bytes = Vec::new();
        for y in 0..3u8 {
            for x in 0..4u8 {
                bytes.extend_from_slice(&[y * 4 + x, 0, 0, 255]);
            }
        }
        let (w, h, out) = crop_rgba(&bytes, 4, 3, Region { x: 1, y: 1, w: 2, h: 2 }).unwrap();
        assert_eq!((w, h), (2, 2));
        let reds: Vec<u8> = out.chunks(4).map(|px| px[0]).collect();
        assert_eq!(reds, vec![5, 6, 9, 10]);
        assert!(crop_rgba(&bytes, 4, 3, Region { x: 9, y: 9, w: 2, h: 2 }).is_none());
    }

    #[test]
    fn without_a_folder_snap_says_so() {
        assert_eq!(
            snap(None, SystemTime::now(), Duration::ZERO),
            Err(SnapError::NoFolder)
        );
    }
}

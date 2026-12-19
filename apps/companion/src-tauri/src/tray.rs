//! The tray: its status line, and the pet (or the brand mark) as its icon.
//! The decisions are in `tibiarise_companion_core::tray`; this only draws
//! them, and only when something changed.

use std::sync::{Arc, Mutex};

use tauri::image::Image;
use tauri::menu::MenuItem;
use tauri::tray::TrayIcon;
use tauri::{AppHandle, Manager, Wry};
use tibiarise_companion_core::filename::EventType;
use tibiarise_companion_core::tray::{self as decide, Activity};

use crate::runtime::Companion;

/// The pet's tray strips, built from `public/riselings` (three poses side by
/// side). Compiled in so the tray never waits on the web view.
static STRIPS: &[(&str, &[u8])] = &[
    ("tray_bo_0_16", include_bytes!("../../public/riselings/tray_bo_0_16.png")),
    ("tray_bo_0_32", include_bytes!("../../public/riselings/tray_bo_0_32.png")),
    ("tray_bo_1_16", include_bytes!("../../public/riselings/tray_bo_1_16.png")),
    ("tray_bo_1_32", include_bytes!("../../public/riselings/tray_bo_1_32.png")),
    ("tray_bo_2_16", include_bytes!("../../public/riselings/tray_bo_2_16.png")),
    ("tray_bo_2_32", include_bytes!("../../public/riselings/tray_bo_2_32.png")),
    ("tray_bo_3_16", include_bytes!("../../public/riselings/tray_bo_3_16.png")),
    ("tray_bo_3_32", include_bytes!("../../public/riselings/tray_bo_3_32.png")),
    ("tray_brasa_0_16", include_bytes!("../../public/riselings/tray_brasa_0_16.png")),
    ("tray_brasa_0_32", include_bytes!("../../public/riselings/tray_brasa_0_32.png")),
    ("tray_brasa_1_16", include_bytes!("../../public/riselings/tray_brasa_1_16.png")),
    ("tray_brasa_1_32", include_bytes!("../../public/riselings/tray_brasa_1_32.png")),
    ("tray_brasa_2_16", include_bytes!("../../public/riselings/tray_brasa_2_16.png")),
    ("tray_brasa_2_32", include_bytes!("../../public/riselings/tray_brasa_2_32.png")),
    ("tray_brasa_3_16", include_bytes!("../../public/riselings/tray_brasa_3_16.png")),
    ("tray_brasa_3_32", include_bytes!("../../public/riselings/tray_brasa_3_32.png")),
    ("tray_brie_0_16", include_bytes!("../../public/riselings/tray_brie_0_16.png")),
    ("tray_brie_0_32", include_bytes!("../../public/riselings/tray_brie_0_32.png")),
    ("tray_brie_1_16", include_bytes!("../../public/riselings/tray_brie_1_16.png")),
    ("tray_brie_1_32", include_bytes!("../../public/riselings/tray_brie_1_32.png")),
    ("tray_brie_2_16", include_bytes!("../../public/riselings/tray_brie_2_16.png")),
    ("tray_brie_2_32", include_bytes!("../../public/riselings/tray_brie_2_32.png")),
    ("tray_brie_3_16", include_bytes!("../../public/riselings/tray_brie_3_16.png")),
    ("tray_brie_3_32", include_bytes!("../../public/riselings/tray_brie_3_32.png")),
    ("tray_musgo_0_16", include_bytes!("../../public/riselings/tray_musgo_0_16.png")),
    ("tray_musgo_0_32", include_bytes!("../../public/riselings/tray_musgo_0_32.png")),
    ("tray_musgo_1_16", include_bytes!("../../public/riselings/tray_musgo_1_16.png")),
    ("tray_musgo_1_32", include_bytes!("../../public/riselings/tray_musgo_1_32.png")),
    ("tray_musgo_2_16", include_bytes!("../../public/riselings/tray_musgo_2_16.png")),
    ("tray_musgo_2_32", include_bytes!("../../public/riselings/tray_musgo_2_32.png")),
    ("tray_musgo_3_16", include_bytes!("../../public/riselings/tray_musgo_3_16.png")),
    ("tray_musgo_3_32", include_bytes!("../../public/riselings/tray_musgo_3_32.png")),
    ("tray_pipo_0_16", include_bytes!("../../public/riselings/tray_pipo_0_16.png")),
    ("tray_pipo_0_32", include_bytes!("../../public/riselings/tray_pipo_0_32.png")),
    ("tray_pipo_1_16", include_bytes!("../../public/riselings/tray_pipo_1_16.png")),
    ("tray_pipo_1_32", include_bytes!("../../public/riselings/tray_pipo_1_32.png")),
    ("tray_pipo_2_16", include_bytes!("../../public/riselings/tray_pipo_2_16.png")),
    ("tray_pipo_2_32", include_bytes!("../../public/riselings/tray_pipo_2_32.png")),
    ("tray_pipo_3_16", include_bytes!("../../public/riselings/tray_pipo_3_16.png")),
    ("tray_pipo_3_32", include_bytes!("../../public/riselings/tray_pipo_3_32.png")),
];

pub struct TrayHandles {
    pub tray: TrayIcon,
    pub status: MenuItem<Wry>,
    pub pause: MenuItem<Wry>,
    last: Mutex<String>,
}

impl TrayHandles {
    pub fn new(tray: TrayIcon, status: MenuItem<Wry>, pause: MenuItem<Wry>) -> Self {
        Self { tray, status, pause, last: Mutex::default() }
    }
}

/// One pose of a strip: a square cell, cut out of the three side by side.
fn pose_icon(strip: &str, cell: u32) -> Option<Image<'static>> {
    let bytes = STRIPS.iter().find(|(name, _)| *name == strip)?.1;
    let image = Image::from_bytes(bytes).ok()?;
    let (width, height) = (image.width(), image.height());
    if height == 0 || (cell + 1) * height > width {
        return None;
    }
    let row = (width * 4) as usize;
    let side = (height * 4) as usize;
    let from = (cell * height * 4) as usize;
    let rgba = image.rgba();
    let mut out = Vec::with_capacity(side * height as usize);
    for y in 0..height as usize {
        out.extend_from_slice(&rgba[y * row + from..y * row + from + side]);
    }
    Some(Image::new_owned(out, height, height))
}

/// Redraws the tray if anything it shows changed. Cheap to call often; safe
/// from any thread (the work runs on the main one).
pub fn refresh(app: &AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || refresh_now(&handle));
}

fn refresh_now(app: &AppHandle) {
    let (Some(handles), Some(companion)) = (
        app.try_state::<TrayHandles>(),
        app.try_state::<Arc<Companion>>(),
    ) else {
        return;
    };
    let ui = companion.snapshot();
    let status = decide::status_line(&Activity {
        paired: ui.phase == "ready",
        paused: ui.paused,
        folder_exists: ui.folder_exists,
        offline: ui.hint == Some("offline"),
        queue_len: ui.queue_len,
    });
    let pause = if ui.paused { "Retomar" } else { "Pausar" };

    let now = chrono::Utc::now();
    let last_boss = ui
        .recent
        .iter()
        .filter(|event| event.event_type == EventType::BossDefeated)
        .map(|event| event.occurred_at)
        .max();
    let pose = decide::pose(ui.hint == Some("noScreenshots"), last_boss, now);
    let scale = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|monitor| monitor.scale_factor())
        .unwrap_or(1.0);
    let strip = ui
        .account
        .as_ref()
        .and_then(|account| account.pet.as_ref())
        .filter(|_| ui.show_pet)
        .map(|pet| {
            decide::strip_name(&pet.species, &pet.stage, pet.aura, decide::icon_size(scale))
        });

    let key = format!("{status}|{pause}|{strip:?}|{pose:?}");
    {
        let mut last = handles.last.lock().unwrap_or_else(|poison| poison.into_inner());
        if *last == key {
            return;
        }
        *last = key;
    }
    let _ = handles.status.set_text(&status);
    let _ = handles.pause.set_text(pause);
    let _ = handles.tray.set_tooltip(Some(format!("tibiarise Companion · {status}")));
    // The pet, or the brand mark when there is none, it is off, or its art
    // is missing.
    let icon = strip
        .and_then(|strip| pose_icon(&strip, pose.cell()))
        .or_else(|| app.default_window_icon().cloned());
    if let Some(icon) = icon {
        let _ = handles.tray.set_icon(Some(icon));
    }
}

/// The pet naps and lets go of the trophy as time passes, with no event to
/// say so: look again every minute.
pub fn start(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_secs(60));
        refresh(&app);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_bundled_strip_has_three_square_poses() {
        for (name, _) in STRIPS {
            for cell in 0..3 {
                let icon = pose_icon(name, cell).unwrap_or_else(|| panic!("{name} cell {cell}"));
                assert_eq!(icon.width(), icon.height(), "{name}");
                assert!(icon.width() == 16 || icon.width() == 32, "{name}");
            }
            assert!(pose_icon(name, 3).is_none(), "{name} has only three poses");
        }
    }

    #[test]
    fn every_strip_the_core_can_name_exists() {
        for species in ["brie", "bo", "brasa", "musgo", "pipo"] {
            for (stage, aura) in [("baby", false), ("young", false), ("adult", false), ("adult", true)] {
                for size in [16, 32] {
                    let name = decide::strip_name(species, stage, aura, size);
                    assert!(STRIPS.iter().any(|(n, _)| *n == name), "{name}");
                }
            }
        }
    }
}

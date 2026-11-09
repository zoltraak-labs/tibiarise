//! Global hotkeys: Snap, Snap with an area, hide/show every mirror, one per
//! preset and one per timer.
//!
//! They are registered with the operating system (`RegisterHotKey` on
//! Windows), which tells us when the exact combination is pressed. We never
//! hook or read the keyboard, and never send a key to Tibia.

use std::str::FromStr;
use std::sync::Arc;
use std::thread;
use std::time::SystemTime;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use tibiarise_companion_core::snap;

use crate::mirrors::MirrorHost;
use crate::runtime::Companion;
use crate::timers::TimersHost;
use crate::{snip, toast};

#[derive(Clone, Serialize)]
pub struct SnapResult {
    pub ok: bool,
    pub message: String,
}

pub fn is_valid(hotkey: &str) -> bool {
    Shortcut::from_str(hotkey.trim()).is_ok()
}

pub fn plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                pressed(app, shortcut);
            }
        })
        .build()
}

fn parse(hotkey: &str) -> Option<Shortcut> {
    let hotkey = hotkey.trim();
    (!hotkey.is_empty()).then(|| Shortcut::from_str(hotkey).ok()).flatten()
}

/// Whether a stored hotkey text is this exact combination.
fn is(stored: &str, shortcut: &Shortcut) -> bool {
    parse(stored).as_ref() == Some(shortcut)
}

fn report(app: &AppHandle, result: SnapResult) {
    toast::show(app, result.ok, &result.message);
    let _ = app.emit("snap-result", result);
}

fn pressed(app: &AppHandle, shortcut: &Shortcut) {
    let Some(companion) = app.try_state::<Arc<Companion>>() else {
        return;
    };
    let (snap_key, region_key, mirrors_key, folder) = {
        let inner = companion.lock();
        (
            inner.settings.snap_hotkey.clone(),
            inner.settings.snap_region_hotkey.clone(),
            inner.settings.mirrors_hotkey.clone(),
            inner.folder.clone(),
        )
    };
    let pressed_at = SystemTime::now();

    if is(&snap_key, shortcut) {
        let app = app.clone();
        // Waiting for the screenshot must not block the hotkey thread.
        thread::spawn(move || {
            let result = match snap::snap(folder.as_deref(), pressed_at, snap::DEFAULT_WAIT) {
                Ok(_) => SnapResult { ok: true, message: "Screenshot copiado.".into() },
                Err(error) => SnapResult { ok: false, message: error.to_string() },
            };
            report(&app, result);
        });
    } else if is(&region_key, shortcut) {
        let app = app.clone();
        thread::spawn(move || {
            let found = match folder.as_deref() {
                Some(folder) => snap::wait_for_screenshot(folder, pressed_at, snap::DEFAULT_WAIT),
                None => Err(snap::SnapError::NoFolder),
            };
            match found {
                Ok(path) => snip::open(&app, path),
                Err(error) => report(&app, SnapResult { ok: false, message: error.to_string() }),
            }
        });
    } else if is(&mirrors_key, shortcut) {
        if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
            mirrors.toggle_hidden();
        }
    } else {
        let matches = |stored: &str| is(stored, shortcut);
        if let Some(timers) = app.try_state::<Arc<TimersHost>>() {
            if timers.toggle_where(matches) {
                return;
            }
        }
        if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
            mirrors.activate_where(matches);
        }
    }
}

/// Registers every hotkey again. Returns the ones the system refused (an
/// invalid combination, or one another program already holds).
pub fn refresh(app: &AppHandle) -> Vec<String> {
    let shortcuts = app.global_shortcut();
    let _ = shortcuts.unregister_all();
    let mut keys = Vec::new();
    if let Some(companion) = app.try_state::<Arc<Companion>>() {
        let inner = companion.lock();
        keys.push(inner.settings.snap_hotkey.clone());
        keys.push(inner.settings.snap_region_hotkey.clone());
        keys.push(inner.settings.mirrors_hotkey.clone());
    }
    if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
        keys.extend(mirrors.hotkeys());
    }
    if let Some(timers) = app.try_state::<Arc<TimersHost>>() {
        keys.extend(timers.hotkeys());
    }
    let mut failed = Vec::new();
    for key in keys.into_iter().filter(|key| !key.trim().is_empty()) {
        match parse(&key) {
            Some(shortcut) => {
                // Two features on one combination: the second one is refused.
                if let Err(error) = shortcuts.register(shortcut) {
                    log::warn!("hotkey {key}: {error}");
                    failed.push(key);
                }
            }
            None => failed.push(key),
        }
    }
    failed
}

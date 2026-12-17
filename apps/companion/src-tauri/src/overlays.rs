//! Keeps the windows that sit over the game (mirrors, the running timers and
//! the Party Live list) out of the way when the player is not in Tibia.
//!
//! Four times a second it asks Windows which window is in front. When that
//! is neither the Tibia client nor one of ours, the overlays hide; when the
//! player comes back to Tibia, they show again. The player can turn this off
//! (`overlays_follow_tibia`).

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager};
use tibiarise_companion_core::mirror::thumbnail::tibia_in_front;

use crate::mirrors::MirrorHost;
use crate::runtime::Companion;

const WATCH: Duration = Duration::from_millis(250);

/// Whether the overlays should be on screen right now.
pub struct Front(AtomicBool);

pub fn is_overlay(label: &str) -> bool {
    label.starts_with("mirror-") || label == "live" || label == crate::timers::OVERLAY
}

pub fn visible(app: &AppHandle) -> bool {
    app.try_state::<Front>()
        .is_none_or(|front| front.0.load(Ordering::Relaxed))
}

fn wanted(app: &AppHandle) -> bool {
    let follow = app
        .try_state::<Arc<Companion>>()
        .is_none_or(|companion| companion.lock().settings.overlays_follow_tibia);
    !follow || tibia_in_front()
}

/// Shows or hides every overlay window to match `visible`.
pub fn apply(app: &AppHandle) {
    let show = visible(app);
    // The editor shows its own copy of the timers list, to drag it.
    let editing = app
        .try_state::<Arc<MirrorHost>>()
        .is_some_and(|mirrors| mirrors.editing());
    for (label, window) in app.webview_windows() {
        if is_overlay(&label) {
            let show = show && !(editing && label == crate::timers::OVERLAY);
            let _ = if show { window.show() } else { window.hide() };
        }
    }
}

pub fn start(app: &AppHandle) {
    app.manage(Front(AtomicBool::new(wanted(app))));
    let app = app.clone();
    thread::spawn(move || loop {
        thread::sleep(WATCH);
        let now = wanted(&app);
        let before = app
            .state::<Front>()
            .0
            .swap(now, Ordering::Relaxed);
        if before != now {
            apply(&app);
        }
    });
}

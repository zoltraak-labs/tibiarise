//! Keeps the app current. It reads the manifest the release workflow puts in
//! downloads.tibiarise.app (`companion/latest.json`), checks the update's
//! signature against the public key in `tauri.conf.json`, and installs it.

use std::sync::Arc;
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager};
use tauri_plugin_updater::UpdaterExt;

use crate::runtime::Companion;

const FIRST_CHECK_AFTER: Duration = Duration::from_secs(60);
const CHECK_EVERY: Duration = Duration::from_secs(6 * 60 * 60);
const IDLE_POLL: Duration = Duration::from_secs(30);

pub fn start(handle: AppHandle) {
    thread::spawn(move || {
        thread::sleep(FIRST_CHECK_AFTER);
        loop {
            if let Err(error) = check_and_install(&handle) {
                // Offline, or no release published yet: try again later.
                log::warn!("update check failed: {error}");
            }
            thread::sleep(CHECK_EVERY);
        }
    });
}

fn check_and_install(handle: &AppHandle) -> tauri_plugin_updater::Result<()> {
    let Some(update) =
        tauri::async_runtime::block_on(async { handle.updater()?.check().await })?
    else {
        return Ok(());
    };
    log::info!("updating {} to {}", update.current_version, update.version);
    let bytes = tauri::async_runtime::block_on(update.download(|_, _| {}, || {}))?;
    // The installer closes the app. A copied hunt waiting in the popup lives
    // only in memory, so let the player answer it first.
    while hunt_is_pending(handle) {
        thread::sleep(IDLE_POLL);
    }
    update.install(bytes)?;
    handle.restart()
}

fn hunt_is_pending(handle: &AppHandle) -> bool {
    handle
        .try_state::<Arc<Companion>>()
        .is_some_and(|companion| companion.lock().pending_hunt.is_some())
}

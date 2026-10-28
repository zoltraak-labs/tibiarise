//! What the windows can ask the app to do.

use std::sync::atomic::Ordering;
use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, State};
use tauri_plugin_autostart::ManagerExt as _;
use tauri_plugin_dialog::DialogExt as _;
use tauri_plugin_opener::OpenerExt as _;
use tibiarise_companion_core::api::{Party, ProfitInput};
use tibiarise_companion_core::clipboard::SessionKind;

use crate::runtime::Companion;
use crate::state::UiState;

type App<'a> = State<'a, Arc<Companion>>;

#[tauri::command]
pub fn get_state(app: App) -> UiState {
    app.snapshot()
}

#[tauri::command]
pub fn choose_folder(app: App, handle: AppHandle) -> UiState {
    if let Some(path) = handle
        .dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|picked| picked.into_path().ok())
    {
        {
            let mut inner = app.lock();
            inner.folder = Some(path.clone());
            inner.settings.screenshots_dir = Some(path);
        }
        app.save_settings();
        if app.lock().token.is_some() {
            app.inner().start_watching();
        }
    }
    app.snapshot()
}

#[tauri::command]
pub fn set_clipboard(app: App, enabled: bool) -> UiState {
    app.lock().settings.clipboard_enabled = enabled;
    app.clipboard_enabled.store(enabled, Ordering::Relaxed);
    app.save_settings();
    app.changed();
    app.snapshot()
}

#[tauri::command]
pub fn set_paused(app: App, paused: bool) -> UiState {
    app.lock().settings.paused = paused;
    app.save_settings();
    app.changed();
    app.snapshot()
}

#[tauri::command]
pub fn get_autostart(handle: AppHandle) -> bool {
    handle.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
pub fn set_autostart(handle: AppHandle, enabled: bool) -> bool {
    let manager = handle.autolaunch();
    let _ = if enabled { manager.enable() } else { manager.disable() };
    manager.is_enabled().unwrap_or(false)
}

#[tauri::command]
pub fn answer_backfill(app: App, import: bool) -> UiState {
    app.inner().answer_backfill(import);
    app.snapshot()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HuntOffer {
    raw: Option<String>,
    kind: Option<SessionKind>,
    parties: Vec<Party>,
    characters: Vec<String>,
    last_party_id: Option<String>,
    last_character: Option<String>,
}

#[tauri::command]
pub fn get_hunt(app: App) -> HuntOffer {
    let inner = app.lock();
    let account = inner.account.as_ref();
    HuntOffer {
        raw: inner.pending_hunt.as_ref().map(|(raw, _)| raw.clone()),
        kind: inner.pending_hunt.as_ref().map(|(_, kind)| *kind),
        parties: account.map(|account| account.parties.clone()).unwrap_or_default(),
        characters: account
            .map(|account| account.characters.iter().map(|c| c.name.clone()).collect())
            .unwrap_or_default(),
        last_party_id: inner.settings.last_party_id.clone(),
        last_character: inner.settings.last_character.clone(),
    }
}

#[tauri::command]
pub async fn save_hunt(app: App<'_>, handle: AppHandle, party_id: String) -> Result<String, String> {
    let companion = app.inner().clone();
    let outcome = tauri::async_runtime::spawn_blocking(move || companion.save_hunt(&party_id))
        .await
        .map_err(|_| "offline".to_string())??;
    crate::windows::close_hunt_popup(&handle);
    Ok(outcome.to_string())
}

#[tauri::command]
pub async fn save_profit(
    app: App<'_>,
    handle: AppHandle,
    character: String,
    hunt_name: Option<String>,
    prey_wildcards: u32,
    boost_tibia_coins: u32,
) -> Result<String, String> {
    let companion = app.inner().clone();
    let input = ProfitInput {
        character_name: character,
        hunt_name: hunt_name.filter(|name| !name.trim().is_empty()),
        prey_wildcards,
        boost_tibia_coins,
    };
    let outcome = tauri::async_runtime::spawn_blocking(move || companion.save_profit(&input))
        .await
        .map_err(|_| "offline".to_string())??;
    crate::windows::close_hunt_popup(&handle);
    Ok(outcome.to_string())
}

#[tauri::command]
pub fn dismiss_hunt(app: App, handle: AppHandle) {
    app.lock().pending_hunt = None;
    crate::windows::close_hunt_popup(&handle);
}

/// Opens a TibiaRise page (a path like `/dashboard/companion`) in the browser.
#[tauri::command]
pub fn open_site(app: App, handle: AppHandle, path: String) {
    let path = if path.starts_with('/') { path } else { format!("/{path}") };
    let _ = handle
        .opener()
        .open_url(format!("{}{}", app.site_url(), path), None::<&str>);
}

#[tauri::command]
pub fn open_folder(app: App, handle: AppHandle) {
    if let Some(folder) = app.lock().folder.clone() {
        let _ = handle.opener().open_path(folder.display().to_string(), None::<&str>);
    }
}

#[tauri::command]
pub fn disconnect(app: App) -> UiState {
    app.inner().disconnect();
    app.snapshot()
}

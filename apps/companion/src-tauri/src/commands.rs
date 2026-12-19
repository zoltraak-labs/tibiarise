//! What the windows can ask the app to do.

use std::sync::atomic::Ordering;
use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, State, WebviewWindow};
use tauri_plugin_autostart::ManagerExt as _;
use tauri_plugin_dialog::DialogExt as _;
use tauri_plugin_opener::OpenerExt as _;
use tibiarise_companion_core::api::{ApiError, Hunt, Party, ProfitInput};
use tibiarise_companion_core::filename::EventType;
use tibiarise_companion_core::clipboard::SessionKind;
use tibiarise_companion_core::mirror::model::{Point, Rect};
use tibiarise_companion_core::snap::Region;

use crate::live::{LiveHost, LivePatch, LiveView};
use crate::timers::{TimerAction, TimersHost, TimersView};
use crate::mirrors::{
    Action, Drawing, EditorInfo, MirrorHost, MirrorsView, Opening, EDITOR,
};
use crate::runtime::Companion;
use crate::state::UiState;

type App<'a> = State<'a, Arc<Companion>>;

/// Runs `work` on a worker thread. Commands that may open, close or move a
/// window must not run on the main thread: on Windows, creating a web view
/// window from there (a synchronous command, a hotkey or a tray click)
/// deadlocks the app.
async fn off_main<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| error.to_string())
}

fn refused_message(refused: &[String]) -> String {
    format!(
        "O Windows não liberou: {}. Outro programa pode estar usando.",
        refused.join(", ")
    )
}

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
    /// Selected first: the last party or character used, if still there.
    default_party_id: Option<String>,
    default_character: Option<String>,
    /// Filled in the name field first, until the player changes it.
    preferred_party_hunt_name: Option<String>,
    preferred_solo_hunt_name: Option<String>,
}

#[tauri::command]
pub fn get_hunt(app: App) -> HuntOffer {
    let inner = app.lock();
    let account = inner.account.as_ref();
    let parties: Vec<Party> = account.map(|account| account.parties.clone()).unwrap_or_default();
    let characters: Vec<String> = account
        .map(|account| account.characters.iter().map(|c| c.name.clone()).collect())
        .unwrap_or_default();
    let party_ids: Vec<String> = parties.iter().map(|party| party.id.clone()).collect();
    HuntOffer {
        raw: inner.pending_hunt.as_ref().map(|(raw, _)| raw.clone()),
        kind: inner.pending_hunt.as_ref().map(|(_, kind)| *kind),
        default_party_id: inner.settings.default_party(&party_ids),
        default_character: inner.settings.default_character(&characters),
        preferred_party_hunt_name: inner.settings.preferred_party_hunt_name.clone(),
        preferred_solo_hunt_name: inner.settings.preferred_solo_hunt_name.clone(),
        parties,
        characters,
    }
}

#[tauri::command]
pub async fn save_hunt(
    app: App<'_>,
    handle: AppHandle,
    party_id: String,
    hunt_name: Option<String>,
    preferred: bool,
) -> Result<String, String> {
    let companion = app.inner().clone();
    let outcome = tauri::async_runtime::spawn_blocking(move || {
        companion.save_hunt(&party_id, hunt_name.as_deref(), preferred)
    })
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
    preferred: bool,
) -> Result<String, String> {
    let companion = app.inner().clone();
    let input = ProfitInput {
        character_name: character,
        hunt_name: hunt_name.filter(|name| !name.trim().is_empty()),
        prey_wildcards,
        boost_tibia_coins,
    };
    let outcome = tauri::async_runtime::spawn_blocking(move || companion.save_profit(&input, preferred))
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

type Mirrors<'a> = State<'a, Arc<MirrorHost>>;

#[tauri::command]
pub fn mirror_state(mirrors: Mirrors) -> MirrorsView {
    mirrors.snapshot()
}

#[tauri::command]
pub async fn mirror_act(
    mirrors: Mirrors<'_>,
    handle: AppHandle,
    action: Action,
) -> Result<MirrorsView, String> {
    if let Action::SetHotkey { hotkey: Some(key), .. } = &action {
        if !key.trim().is_empty() && !crate::hotkeys::is_valid(key) {
            return Err("Atalho inválido. Exemplo: Ctrl+Alt+1.".into());
        }
    }
    let mirrors = mirrors.inner().clone();
    off_main(move || {
        let view = mirrors.act(action)?;
        let refused = crate::hotkeys::refresh(&handle);
        if refused.is_empty() {
            Ok(view)
        } else {
            Err(refused_message(&refused))
        }
    })
    .await?
}

/// Opens the editor over Tibia. `guide` names what to capture first and
/// `area` selects a mirror that exists.
#[tauri::command]
pub async fn mirror_open_editor(
    mirrors: Mirrors<'_>,
    guide: Option<String>,
    area: Option<String>,
) -> Result<(), String> {
    let mirrors = mirrors.inner().clone();
    off_main(move || mirrors.open_editor(Opening { guide, area })).await?
}

#[tauri::command]
pub async fn mirror_close_editor(mirrors: Mirrors<'_>) -> Result<(), String> {
    let mirrors = mirrors.inner().clone();
    off_main(move || mirrors.close_editor()).await
}

#[tauri::command]
pub fn mirror_editor_info(mirrors: Mirrors) -> Option<EditorInfo> {
    mirrors.editor_info()
}

#[tauri::command]
pub async fn mirror_place_area(
    mirrors: Mirrors<'_>,
    name: String,
    captured: Rect,
    size: (u32, u32),
    at: Point,
) -> Result<String, String> {
    let mirrors = mirrors.inner().clone();
    off_main(move || mirrors.place_area(&name, captured, size, at)).await?
}

#[tauri::command]
pub async fn mirror_recapture(
    mirrors: Mirrors<'_>,
    area_id: String,
    captured: Rect,
    size: (u32, u32),
) -> Result<(), String> {
    let mirrors = mirrors.inner().clone();
    off_main(move || mirrors.recapture(&area_id, captured, size)).await?
}

/// Shows live crops inside the window that asks.
#[tauri::command]
pub fn mirror_draw(mirrors: Mirrors, window: WebviewWindow, drawings: Vec<Drawing>) {
    if matches!(window.label(), "main" | EDITOR) {
        mirrors.draw(&window, drawings);
    }
}

/// Sets the Snap, hide-all and editor hotkeys. An empty one turns that hotkey off.
#[tauri::command]
pub async fn set_hotkeys(
    app: App<'_>,
    handle: AppHandle,
    snap: String,
    snap_region: String,
    mirrors: String,
    editor: String,
) -> Result<UiState, String> {
    for key in [&snap, &snap_region, &mirrors, &editor] {
        if !key.trim().is_empty() && !crate::hotkeys::is_valid(key) {
            return Err("Atalho inválido. Exemplo: Ctrl+Shift+S.".into());
        }
    }
    let app = app.inner().clone();
    off_main(move || {
        {
            let mut inner = app.lock();
            inner.settings.snap_hotkey = snap.trim().to_string();
            inner.settings.snap_region_hotkey = snap_region.trim().to_string();
            inner.settings.mirrors_hotkey = mirrors.trim().to_string();
            inner.settings.editor_hotkey = editor.trim().to_string();
        }
        app.save_settings();
        let refused = crate::hotkeys::refresh(&handle);
        app.changed();
        if refused.is_empty() {
            Ok(app.snapshot())
        } else {
            Err(refused_message(&refused))
        }
    })
    .await?
}

/// Turns "only while Tibia is in front" on or off for mirrors and the party
/// overlay.
#[tauri::command]
pub async fn set_overlays_follow(app: App<'_>, handle: AppHandle, follow: bool) -> Result<UiState, String> {
    let app = app.inner().clone();
    off_main(move || {
        app.lock().settings.overlays_follow_tibia = follow;
        app.save_settings();
        app.changed();
        crate::overlays::apply(&handle);
        app.snapshot()
    })
    .await
}

/// "Mostrar o pet": the tray icon is the pet, and it gets notifications.
#[tauri::command]
pub fn set_show_pet(app: App, show: bool) -> UiState {
    let changed = {
        let mut inner = app.lock();
        let changed = inner.settings.show_pet != show;
        inner.settings.show_pet = show;
        changed
    };
    if changed {
        app.save_settings();
        app.changed();
    }
    app.snapshot()
}

/// The screenshot events the app skips.
#[tauri::command]
pub fn set_ignored_events(app: App, events: Vec<EventType>) -> UiState {
    let mut events = events;
    events.dedup();
    app.lock().settings.ignored_events = events;
    app.save_settings();
    app.changed();
    app.snapshot()
}

/// The hunts the account saved lately, for the Hunts page.
#[tauri::command]
pub async fn hunts(app: App<'_>) -> Result<Vec<Hunt>, String> {
    let app = app.inner().clone();
    off_main(move || match app.api().hunts() {
        Ok(hunts) => Ok(hunts),
        Err(ApiError::Unauthorized) => {
            app.unpaired();
            Err("unauthorized".to_string())
        }
        Err(_) => Err("offline".to_string()),
    })
    .await?
}

#[tauri::command]
pub fn live_state(live: State<'_, Arc<LiveHost>>) -> LiveView {
    live.view()
}

#[tauri::command]
pub async fn live_set(live: State<'_, Arc<LiveHost>>, patch: LivePatch) -> Result<LiveView, String> {
    let live = live.inner().clone();
    off_main(move || live.patch(patch)).await
}

#[tauri::command]
pub fn timers_state(timers: State<'_, Arc<TimersHost>>) -> TimersView {
    timers.view()
}

#[tauri::command]
pub async fn timers_act(
    timers: State<'_, Arc<TimersHost>>,
    handle: AppHandle,
    action: TimerAction,
) -> Result<TimersView, String> {
    if let TimerAction::SetHotkey { hotkey: Some(key), .. }
    | TimerAction::Add { hotkey: Some(key), .. } = &action
    {
        if !key.trim().is_empty() && !crate::hotkeys::is_valid(key) {
            return Err("Atalho inválido. Exemplo: Ctrl+1.".into());
        }
    }
    let timers = timers.inner().clone();
    off_main(move || {
        let view = timers.act(action)?;
        let refused = crate::hotkeys::refresh(&handle);
        if refused.is_empty() {
            Ok(view)
        } else {
            Err(refused_message(&refused))
        }
    })
    .await?
}

#[tauri::command]
pub fn snip_image(handle: AppHandle) -> Option<crate::snip::SnipImage> {
    crate::snip::image(&handle)
}

#[tauri::command]
pub async fn snip_crop(handle: AppHandle, region: Region) -> Result<(), String> {
    off_main(move || crate::snip::crop(&handle, region)).await
}

#[tauri::command]
pub async fn snip_cancel(handle: AppHandle) -> Result<(), String> {
    off_main(move || crate::snip::close(&handle)).await
}

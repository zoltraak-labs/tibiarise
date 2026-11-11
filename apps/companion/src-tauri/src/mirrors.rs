//! Mirror windows and the area picker.
//!
//! A mirror window is an ordinary window of ours; Windows (DWM) draws the
//! chosen crop of the Tibia window inside it (`core::mirror::thumbnail`), so
//! no frame ever reaches this program. This file only creates, places and
//! closes windows and tells DWM which rectangle to show. The rules are in
//! `core/src/mirror` and in `.specs/features/companion-vision/spec.md`.
//!
//! Like `runtime.rs` it needs a Tauri `AppHandle`, so it is covered by manual
//! UAT (`WINDOWS-UAT.md`); every decision it makes is a function in `core`.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};
use tibiarise_companion_core::mirror::model::{
    crop_from_screen, default_position, MirrorError, Mirrors, Point, Rect,
};
use tibiarise_companion_core::mirror::thumbnail::{find_tibia, Thumbnail, TibiaWindow};

const PICKER: &str = "picker";
const TICK: Duration = Duration::from_millis(1000);

/// What the windows render: the saved mirrors plus whether Tibia is open.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MirrorsView {
    #[serde(flatten)]
    pub mirrors: Mirrors,
    pub tibia_found: bool,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Action {
    CreatePreset { name: String },
    RenamePreset { id: String, name: String },
    DuplicatePreset { id: String },
    DeletePreset { id: String },
    Activate { id: String },
    SetHotkey { id: String, hotkey: Option<String> },
    EditArea { preset_id: String, area_id: String, name: Option<String>, scale: Option<u8> },
    RemoveArea { preset_id: String, area_id: String },
    SetLocked { locked: bool },
    SetHidden { hidden: bool },
}

#[derive(Default)]
struct Live {
    tibia: Option<isize>,
    thumbs: HashMap<String, Thumbnail>,
    /// The size each mirror window was last given or dragged to, so a sync
    /// does not fight a resize the player is doing.
    applied: HashMap<String, (u32, u32)>,
    dirty: bool,
}

pub struct MirrorHost {
    handle: AppHandle,
    path: PathBuf,
    state: Mutex<Mirrors>,
    live: Mutex<Live>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn label(area_id: &str) -> String {
    format!("mirror-{area_id}")
}

#[cfg(windows)]
fn hwnd_of(window: &WebviewWindow) -> Option<isize> {
    window.hwnd().ok().map(|hwnd| hwnd.0 as isize)
}

#[cfg(not(windows))]
fn hwnd_of(_window: &WebviewWindow) -> Option<isize> {
    None
}

impl MirrorHost {
    pub fn start(handle: AppHandle, data_dir: PathBuf) -> Arc<Self> {
        let path = data_dir.join("mirrors.json");
        let host = Arc::new(Self {
            handle,
            state: Mutex::new(Mirrors::load(&path)),
            path,
            live: Mutex::new(Live::default()),
        });
        let worker = host.clone();
        // Windows are only created from this thread or from async commands:
        // creating one on the main thread deadlocks on Windows.
        thread::spawn(move || loop {
            worker.tick();
            thread::sleep(TICK);
        });
        host
    }

    pub fn snapshot(&self) -> MirrorsView {
        MirrorsView {
            mirrors: lock(&self.state).clone(),
            tibia_found: find_tibia().is_some(),
        }
    }

    fn emit(&self) {
        let _ = self.handle.emit("mirrors-changed", self.snapshot());
    }

    fn save(&self) {
        if let Err(error) = lock(&self.state).save(&self.path) {
            log::warn!("could not save mirrors: {error:#}");
        }
    }

    /// Runs once a second: saves moved windows, and re-attaches every mirror
    /// when Tibia opens, closes or restarts.
    fn tick(&self) {
        let tibia = find_tibia();
        let handle = tibia.map(|tibia| tibia.handle);
        let (changed, dirty) = {
            let mut live = lock(&self.live);
            let changed = live.tibia != handle;
            if changed {
                live.tibia = handle;
                live.thumbs.clear();
            }
            (changed, std::mem::take(&mut live.dirty))
        };
        if dirty {
            self.save();
        }
        if changed || dirty {
            self.emit();
        }
        self.sync_with(tibia);
    }

    pub fn sync(&self) {
        self.sync_with(find_tibia());
    }

    /// Makes the open windows match the active preset: one window per area,
    /// none when hidden, and a DWM thumbnail in each while Tibia is open.
    fn sync_with(&self, tibia: Option<TibiaWindow>) {
        let (areas, hidden, locked) = {
            let state = lock(&self.state);
            (
                state.active_preset().map(|preset| preset.areas.clone()).unwrap_or_default(),
                state.hidden,
                state.locked,
            )
        };
        let wanted: Vec<_> = if hidden { Vec::new() } else { areas };

        for window in self.handle.webview_windows().into_values() {
            let name = window.label().to_string();
            let keep = name
                .strip_prefix("mirror-")
                .is_some_and(|id| wanted.iter().any(|area| area.id == id));
            if name.starts_with("mirror-") && !keep {
                let mut live = lock(&self.live);
                live.thumbs.remove(&name["mirror-".len()..]);
                live.applied.remove(&name["mirror-".len()..]);
                drop(live);
                let _ = window.close();
            }
        }

        let sizes: Vec<_> = wanted.iter().map(|area| area.size()).collect();
        let screen_width = self
            .handle
            .primary_monitor()
            .ok()
            .flatten()
            .map_or(1920, |monitor| monitor.size().width);

        for (index, area) in wanted.iter().enumerate() {
            let (w, h) = area.size();
            let name = label(&area.id);
            let window = match self.handle.get_webview_window(&name) {
                Some(window) => window,
                None => {
                    let at = area
                        .position
                        .unwrap_or_else(|| default_position(index, &sizes, screen_width));
                    let url = format!("index.html?view=mirror&id={}", area.id);
                    let built = WebviewWindowBuilder::new(&self.handle, &name, WebviewUrl::App(url.into()))
                        .title(&area.name)
                        .inner_size(f64::from(w), f64::from(h))
                        .decorations(false)
                        .resizable(!locked)
                        .maximizable(false)
                        .minimizable(false)
                        .always_on_top(true)
                        .skip_taskbar(true)
                        .shadow(false)
                        .focused(false)
                        .visible(false)
                        .background_color(tauri::window::Color(22, 23, 26, 255))
                        .build();
                    match built {
                        Ok(window) => {
                            // Stored positions are physical pixels, as the
                            // Moved event reports them; the builder would
                            // read them as logical ones and drift with the
                            // Windows display scale.
                            let _ = window.set_position(PhysicalPosition::new(at.x, at.y));
                            if crate::overlays::visible(&self.handle) {
                                let _ = window.show();
                            }
                            window
                        }
                        Err(error) => {
                            log::error!("could not open mirror {name}: {error}");
                            continue;
                        }
                    }
                }
            };
            // Only resize when the saved size changed (a scale was picked, a
            // preset switched): resizing on every tick would undo the size
            // the player is dragging the window to.
            let resize = lock(&self.live).applied.get(&area.id) != Some(&(w, h));
            if resize {
                let _ = window.set_size(PhysicalSize::new(w, h));
                lock(&self.live).applied.insert(area.id.clone(), (w, h));
            }
            // Unlocked, the edges resize the window to any size.
            let _ = window.set_resizable(!locked);
            // Locked: clicks go through the mirror to whatever is below,
            // as if it were not there, and the keyboard stays in Tibia.
            // Windows routes them; we never pass input on ourselves.
            let _ = window.set_ignore_cursor_events(locked);

            let (Some(tibia), Some(ours)) = (tibia, hwnd_of(&window)) else {
                lock(&self.live).thumbs.remove(&area.id);
                continue;
            };
            let mut live = lock(&self.live);
            if !live.thumbs.contains_key(&area.id) {
                match Thumbnail::attach(ours, tibia.handle) {
                    Ok(thumb) => {
                        live.thumbs.insert(area.id.clone(), thumb);
                    }
                    Err(error) => {
                        log::warn!("mirror {name}: {error}");
                        continue;
                    }
                }
            }
            if let Some(thumb) = live.thumbs.get(&area.id) {
                if let Err(error) = thumb.show(area.crop, (w, h), if locked { 0 } else { 3 }) {
                    log::warn!("mirror {name}: {error}");
                    live.thumbs.remove(&area.id);
                }
            }
        }
    }

    /// A mirror window was dragged: remember where it is.
    pub fn moved(&self, window_label: &str, x: i32, y: i32) {
        let Some(area_id) = window_label.strip_prefix("mirror-") else {
            return;
        };
        let mut state = lock(&self.state);
        let Some(preset_id) = state.active.clone() else {
            return;
        };
        if state.move_area(&preset_id, area_id, Point { x, y }).is_ok() {
            lock(&self.live).dirty = true;
        }
    }

    /// A mirror window was resized by the player: keep that size and redraw
    /// the crop to fill it. Sizes we set ourselves come back here too and
    /// change nothing.
    pub fn resized(&self, window_label: &str, w: u32, h: u32) {
        let Some(area_id) = window_label.strip_prefix("mirror-") else {
            return;
        };
        // A minimized or zero-sized report is not a size to keep.
        if w == 0 || h == 0 {
            return;
        }
        let (crop, locked, size) = {
            let mut state = lock(&self.state);
            let Some(preset_id) = state.active.clone() else {
                return;
            };
            if state.locked {
                return;
            }
            let current = state
                .active_preset()
                .and_then(|preset| preset.areas.iter().find(|area| area.id == area_id))
                .map(|area| (area.crop, area.size()));
            let Some((crop, current)) = current else {
                return;
            };
            if current == (w, h) {
                return;
            }
            let Ok(size) = state.resize_area(&preset_id, area_id, (w, h)) else {
                return;
            };
            (crop, state.locked, size)
        };
        let mut live = lock(&self.live);
        live.applied.insert(area_id.to_string(), size);
        live.dirty = true;
        if let Some(thumb) = live.thumbs.get(area_id) {
            let _ = thumb.show(crop, size, if locked { 0 } else { 3 });
        }
    }

    pub fn act(&self, action: Action) -> Result<MirrorsView, String> {
        let result = {
            let mut state = lock(&self.state);
            match action {
                Action::CreatePreset { name } => state.create_preset(&name).map(|_| ()),
                Action::RenamePreset { id, name } => state.rename_preset(&id, &name),
                Action::DuplicatePreset { id } => state.duplicate_preset(&id).map(|_| ()),
                Action::DeletePreset { id } => state.delete_preset(&id).map(|()| {
                    state.ensure_one_preset();
                }),
                Action::Activate { id } => state.set_active(&id),
                Action::SetHotkey { id, hotkey } => state.set_hotkey(&id, hotkey),
                Action::EditArea { preset_id, area_id, name, scale } => {
                    state.edit_area(&preset_id, &area_id, name.as_deref(), None, scale)
                }
                Action::RemoveArea { preset_id, area_id } => state.remove_area(&preset_id, &area_id),
                Action::SetLocked { locked } => {
                    state.locked = locked;
                    Ok(())
                }
                Action::SetHidden { hidden } => {
                    state.hidden = hidden;
                    Ok(())
                }
            }
        };
        result.map_err(|error: MirrorError| error.to_string())?;
        self.save();
        self.sync();
        self.emit();
        Ok(self.snapshot())
    }

    /// Activates the preset whose hotkey matches. Returns whether one did.
    pub fn activate_where(&self, matches: impl Fn(&str) -> bool) -> bool {
        let id = lock(&self.state)
            .presets
            .iter()
            .find(|preset| preset.hotkey.as_deref().is_some_and(&matches))
            .map(|preset| preset.id.clone());
        match id {
            Some(id) => {
                let _ = self.act(Action::Activate { id });
                true
            }
            None => false,
        }
    }

    /// The tray's "next preset": cycles through them.
    pub fn next_preset(&self) {
        let next = lock(&self.state).next_preset_id();
        if let Some(id) = next {
            let _ = self.act(Action::Activate { id });
        }
    }

    pub fn toggle_hidden(&self) {
        let hidden = !lock(&self.state).hidden;
        let _ = self.act(Action::SetHidden { hidden });
    }

    pub fn hotkeys(&self) -> Vec<String> {
        lock(&self.state)
            .presets
            .iter()
            .filter_map(|preset| preset.hotkey.clone())
            .collect()
    }

    /// Puts a transparent layer exactly over the Tibia client area, so the
    /// player sees the live game below and draws the crop on it.
    pub fn open_picker(&self) -> Result<(), String> {
        let tibia = find_tibia().ok_or("Abra o Tibia e entre em um personagem primeiro.")?;
        if let Some(window) = self.handle.get_webview_window(PICKER) {
            let _ = window.close();
        }
        let (w, h) = tibia.client_size;
        let window = WebviewWindowBuilder::new(
            &self.handle,
            PICKER,
            WebviewUrl::App("index.html?view=picker".into()),
        )
        .title("Nova área")
        .decorations(false)
        .resizable(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(false)
        .visible(false)
        .build()
        .map_err(|error| error.to_string())?;
        let _ = window.set_position(PhysicalPosition::new(tibia.client_origin.x, tibia.client_origin.y));
        let _ = window.set_size(PhysicalSize::new(w, h));
        let _ = window.show();
        let _ = window.set_focus();
        Ok(())
    }

    pub fn close_picker(&self) {
        if let Some(window) = self.handle.get_webview_window(PICKER) {
            let _ = window.close();
        }
    }

    /// The crop the player drew, in physical pixels of the picker layer, plus
    /// the existing areas to show as outlines.
    pub fn picker_info(&self) -> Option<PickerInfo> {
        let tibia = find_tibia()?;
        let state = lock(&self.state);
        Some(PickerInfo {
            client_size: tibia.client_size,
            areas: state.active_preset().map(|preset| preset.areas.clone()).unwrap_or_default(),
        })
    }

    /// Moves or resizes an existing area from the picker layer. `drawn` is
    /// relative to the layer, like in `create_area`.
    pub fn edit_crop(&self, area_id: &str, drawn: Rect) -> Result<PickerInfo, String> {
        let tibia = find_tibia().ok_or("O Tibia foi fechado. Abra de novo e refaça a área.")?;
        let on_screen = Rect {
            x: drawn.x + tibia.client_origin.x,
            y: drawn.y + tibia.client_origin.y,
            ..drawn
        };
        let crop = crop_from_screen(on_screen, tibia.client_origin, tibia.client_size)
            .ok_or("A área ficou pequena demais ou fora da janela do Tibia.")?;
        {
            let mut state = lock(&self.state);
            let preset = state.active.clone().ok_or("Não há preset ativo.")?;
            state
                .edit_area(&preset, area_id, None, Some(crop), None)
                .map_err(|error| error.to_string())?;
        }
        self.save();
        self.sync();
        self.emit();
        self.picker_info().ok_or_else(|| "O Tibia foi fechado.".to_string())
    }

    pub fn create_area(&self, name: &str, drawn: Rect, scale: u8) -> Result<MirrorsView, String> {
        let tibia = find_tibia().ok_or("O Tibia foi fechado. Abra de novo e refaça a área.")?;
        // `drawn` is relative to the layer, which sits on the client origin.
        let on_screen = Rect {
            x: drawn.x + tibia.client_origin.x,
            y: drawn.y + tibia.client_origin.y,
            ..drawn
        };
        let crop = crop_from_screen(on_screen, tibia.client_origin, tibia.client_size)
            .ok_or("Escolha uma área maior, dentro da janela do Tibia.")?;
        {
            let mut state = lock(&self.state);
            state.ensure_one_preset();
            let preset = state.active.clone().ok_or("Não há preset ativo.")?;
            state
                .add_area(&preset, name, crop, scale)
                .map_err(|error| error.to_string())?;
        }
        self.save();
        self.close_picker();
        self.sync();
        self.emit();
        Ok(self.snapshot())
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickerInfo {
    pub client_size: (u32, u32),
    pub areas: Vec<tibiarise_companion_core::mirror::model::Area>,
}

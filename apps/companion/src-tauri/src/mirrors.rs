//! Mirror windows and the editor that places them.
//!
//! A mirror window is an ordinary window of ours; Windows (DWM) draws the
//! chosen crop of the Tibia window inside it (`core::mirror::thumbnail`), so
//! no frame ever reaches this program. This file only creates, places and
//! closes windows and tells DWM which rectangle to show. The rules are in
//! `core/src/mirror` and in `.specs/features/companion-vision/spec.md`.
//!
//! Like `runtime.rs` it needs a Tauri `AppHandle`, so it is covered by manual
//! manual testing on Windows; every decision it makes is a function in `core`.

use std::collections::{HashMap, HashSet};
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
    crop_from_screen, default_position, Area, AreaChange, History, MirrorError, Mirrors, Point,
    Rect, Screen,
};
use tibiarise_companion_core::mirror::thumbnail::{find_tibia, Thumbnail, TibiaWindow};

pub const EDITOR: &str = "editor";
/// The countdown under a mirror, in CSS pixels (`.mirror-strip`).
const STRIP: f64 = 22.0;
/// The frame that shows a mirror can be dragged, and the one with its colour.
const DRAG_FRAME: u32 = 3;
const COLOR_FRAME: u32 = 2;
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
    ChangeArea { preset_id: String, area_id: String, change: AreaChange },
    RemoveArea { preset_id: String, area_id: String },
    Undo,
    SetHidden { hidden: bool },
}

/// One crop a page asks to see inside its own window.
#[derive(Deserialize)]
pub struct Drawing {
    key: String,
    /// Pixels of the Tibia client area.
    crop: Rect,
    /// Pixels of the page's window.
    dest: Rect,
}

/// What the editor opens on.
#[derive(Default)]
pub struct Opening {
    /// What the player wants to mirror first ("Colar"), used as its name.
    pub guide: Option<String>,
    /// The mirror to select.
    pub area: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditorInfo {
    pub screen: Screen,
    /// The Tibia client area on that same plane.
    pub tibia: Rect,
    pub preset_id: String,
    /// The mirrors on this screen, hidden ones included.
    pub areas: Vec<Area>,
}

#[derive(Default)]
struct Live {
    tibia: Option<isize>,
    thumbs: HashMap<String, Thumbnail>,
    /// Crops drawn inside the editor and the main window, by window label.
    drawn: HashMap<String, HashMap<String, Thumbnail>>,
    /// The size each mirror window was last given or dragged to, so a sync
    /// does not fight a resize the player is doing.
    applied: HashMap<String, (u32, u32)>,
    /// Areas with a running timer, which shows in a strip under the crop.
    strips: HashSet<String>,
    /// The screen the open editor covers.
    editor: Option<Screen>,
    dirty: bool,
}

pub struct MirrorHost {
    handle: AppHandle,
    path: PathBuf,
    state: Mutex<Mirrors>,
    history: Mutex<History>,
    live: Mutex<Live>,
    /// One sync at a time: two at once could open the same window twice.
    syncing: Mutex<()>,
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

/// "#rrggbb" as a window background.
fn background(color: Option<&str>) -> tauri::window::Color {
    let channel = |at: usize| {
        color
            .and_then(|color| color.get(at..at + 2))
            .and_then(|hex| u8::from_str_radix(hex, 16).ok())
    };
    match (channel(1), channel(3), channel(5)) {
        (Some(r), Some(g), Some(b)) => tauri::window::Color(r, g, b, 255),
        _ => tauri::window::Color(22, 23, 26, 255),
    }
}

impl MirrorHost {
    pub fn start(handle: AppHandle, data_dir: PathBuf) -> Arc<Self> {
        let path = data_dir.join("mirrors.json");
        // Only the open editor unlocks them.
        let mut mirrors = Mirrors::load(&path);
        mirrors.locked = true;
        let host = Arc::new(Self {
            handle,
            state: Mutex::new(mirrors),
            history: Mutex::new(History::default()),
            path,
            live: Mutex::new(Live::default()),
            syncing: Mutex::new(()),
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
                live.drawn.clear();
            }
            (changed, std::mem::take(&mut live.dirty))
        };
        if dirty {
            self.save();
        }
        if changed || dirty {
            self.emit();
        }
        if handle.is_none() {
            // Nothing left to capture from.
            self.close_editor();
        }
        self.sync_with(tibia);
    }

    pub fn sync(&self) {
        self.sync_with(find_tibia());
    }

    /// Makes the open windows match the active preset: one window per area,
    /// none when hidden, and a DWM thumbnail in each while Tibia is open.
    fn sync_with(&self, tibia: Option<TibiaWindow>) {
        let _one = lock(&self.syncing);
        let (areas, hidden, locked) = {
            let state = lock(&self.state);
            (
                state.active_preset().map(|preset| preset.areas.clone()).unwrap_or_default(),
                state.hidden,
                state.locked,
            )
        };
        let (editor, strips) = {
            let live = lock(&self.live);
            (live.editor, live.strips.clone())
        };
        // The editor draws the mirrors of its own screen, so their windows
        // step aside; the ones on another screen stay and can be dragged.
        let wanted: Vec<_> = areas
            .into_iter()
            .filter(|area| !hidden && !area.hidden)
            .filter(|area| match (editor, area.position) {
                (Some(screen), Some(at)) => !screen.holds(at, area.size()),
                (Some(_), None) => false,
                (None, _) => true,
            })
            .collect();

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
                        .background_color(background(area.color.as_deref()))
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
            let full = (w, h + self.strip(&window, strips.contains(&area.id)));
            let resize = lock(&self.live).applied.get(&area.id) != Some(&full);
            if resize {
                lock(&self.live).applied.insert(area.id.clone(), full);
                let _ = window.set_size(PhysicalSize::new(full.0, full.1));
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
                if let Err(error) = thumb.show(area.crop, (w, h), frame(locked, area)) {
                    log::warn!("mirror {name}: {error}");
                    live.thumbs.remove(&area.id);
                }
            }
        }
    }

    /// The height a running timer adds to a mirror window, in pixels.
    fn strip(&self, window: &WebviewWindow, shown: bool) -> u32 {
        if shown {
            (STRIP * window.scale_factor().unwrap_or(1.0)).round() as u32
        } else {
            0
        }
    }

    /// The areas whose timer is on the clock now. Their windows grow by a
    /// strip with the countdown, below the crop: nothing is ever drawn over
    /// the game's own image.
    pub fn set_strips(&self, areas: HashSet<String>) {
        {
            let mut live = lock(&self.live);
            if live.strips == areas {
                return;
            }
            live.strips = areas;
        }
        self.sync();
    }

    /// A mirror window was dragged: remember where it is.
    pub fn moved(&self, window_label: &str, x: i32, y: i32) {
        let Some(area_id) = window_label.strip_prefix("mirror-") else {
            return;
        };
        let mut state = lock(&self.state);
        // Windows moves windows too (a monitor was unplugged); only the
        // player's own drag counts.
        if state.locked {
            return;
        }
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
        if lock(&self.live).applied.get(area_id) == Some(&(w, h)) {
            return;
        }
        let shown = lock(&self.live).strips.contains(area_id);
        let strip = self
            .handle
            .get_webview_window(window_label)
            .map_or(0, |window| self.strip(&window, shown));
        let picture = (w, h.saturating_sub(strip));
        let area = {
            let mut state = lock(&self.state);
            if state.locked {
                return;
            }
            let Some(preset_id) = state.active.clone() else {
                return;
            };
            if state.resize_area(&preset_id, area_id, picture).is_err() {
                return;
            }
            state
                .active_preset()
                .and_then(|preset| preset.areas.iter().find(|area| area.id == area_id))
                .cloned()
        };
        let Some(area) = area else { return };
        let mut live = lock(&self.live);
        live.applied.insert(area_id.to_string(), (w, h));
        live.dirty = true;
        if let Some(thumb) = live.thumbs.get(area_id) {
            let _ = thumb.show(area.crop, area.size(), frame(false, &area));
        }
    }

    pub fn act(&self, action: Action) -> Result<MirrorsView, String> {
        let result = {
            let mut state = lock(&self.state);
            let mut history = lock(&self.history);
            if matches!(
                action,
                Action::ChangeArea { .. } | Action::RemoveArea { .. } | Action::DeletePreset { .. }
            ) {
                history.remember(&state);
            }
            match action {
                Action::CreatePreset { name } => state.create_preset(&name).map(|_| ()),
                Action::RenamePreset { id, name } => state.rename_preset(&id, &name),
                Action::DuplicatePreset { id } => state.duplicate_preset(&id).map(|_| ()),
                Action::DeletePreset { id } => state.delete_preset(&id).map(|()| {
                    state.ensure_one_preset();
                }),
                Action::Activate { id } => state.set_active(&id),
                Action::SetHotkey { id, hotkey } => state.set_hotkey(&id, hotkey),
                Action::ChangeArea { preset_id, area_id, change } => {
                    state.change_area(&preset_id, &area_id, change)
                }
                Action::RemoveArea { preset_id, area_id } => state.remove_area(&preset_id, &area_id),
                Action::Undo => {
                    history.undo(&mut state);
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
        if self.editing() {
            return;
        }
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

    pub fn editing(&self) -> bool {
        lock(&self.live).editor.is_some()
    }

    pub fn toggle_editor(&self) -> Result<(), String> {
        if self.editing() {
            self.close_editor();
            Ok(())
        } else {
            self.open_editor(Opening::default())
        }
    }

    /// Covers the screen Tibia is on with a transparent layer: the game stays
    /// live below, and the player captures crops and places mirrors on it.
    pub fn open_editor(&self, opening: Opening) -> Result<(), String> {
        let tibia = find_tibia().ok_or("Abra o Tibia e entre em um personagem primeiro.")?;
        if let Some(window) = self.handle.get_webview_window(EDITOR) {
            let _ = window.set_focus();
            return Ok(());
        }
        let screen = self.screen_of(&tibia).ok_or("Não encontrei a tela do Tibia.")?;
        {
            let mut state = lock(&self.state);
            state.ensure_one_preset();
            state.hidden = false;
            state.locked = false;
            // A mirror that never had a place gets one, so it can be dragged.
            let areas = state.active_preset().map(|preset| preset.areas.clone()).unwrap_or_default();
            let sizes: Vec<_> = areas.iter().map(Area::size).collect();
            let preset = state.active.clone().unwrap_or_default();
            for (index, area) in areas.iter().enumerate().filter(|(_, area)| area.position.is_none()) {
                let at = default_position(index, &sizes, screen.size.0);
                let at = Point { x: at.x + screen.origin.x, y: at.y + screen.origin.y };
                let _ = state.move_area(&preset, &area.id, at);
            }
        }
        let mut url = "index.html?view=editor".to_string();
        for (key, value) in [("guide", opening.guide), ("area", opening.area)] {
            if let Some(value) = value {
                url.push_str(&format!("&{key}={}", crate::toast::encode(&value)));
            }
        }
        let built = WebviewWindowBuilder::new(&self.handle, EDITOR, WebviewUrl::App(url.into()))
            .title("Ajustar mirrors")
            .decorations(false)
            .resizable(false)
            .transparent(true)
            .always_on_top(true)
            .skip_taskbar(true)
            .shadow(false)
            .visible(false)
            .build();
        let window = match built {
            Ok(window) => window,
            Err(error) => {
                lock(&self.state).locked = true;
                return Err(error.to_string());
            }
        };
        lock(&self.live).editor = Some(screen);
        let _ = window.set_position(PhysicalPosition::new(screen.origin.x, screen.origin.y));
        let _ = window.set_size(PhysicalSize::new(screen.size.0, screen.size.1));
        if let Some(main) = self.handle.get_webview_window("main") {
            let _ = main.hide();
        }
        self.sync();
        crate::overlays::apply(&self.handle);
        let _ = window.show();
        let _ = window.set_focus();
        self.emit();
        Ok(())
    }

    /// Locks everything in place and goes back to the game. Safe to call with
    /// no editor open.
    pub fn close_editor(&self) {
        {
            let mut live = lock(&self.live);
            if live.editor.take().is_none() {
                return;
            }
            live.drawn.remove(EDITOR);
        }
        let any = {
            let mut state = lock(&self.state);
            state.locked = true;
            state.active_preset().is_some_and(|preset| !preset.areas.is_empty())
        };
        if let Some(window) = self.handle.get_webview_window(EDITOR) {
            let _ = window.close();
        }
        self.save();
        self.sync();
        crate::overlays::apply(&self.handle);
        self.emit();
        if any {
            crate::toast::show(&self.handle, true, "Tudo travado. O clique passa para o Tibia.");
        }
    }

    /// The monitor that holds the middle of the Tibia window.
    fn screen_of(&self, tibia: &TibiaWindow) -> Option<Screen> {
        let screens: Vec<Screen> = self
            .handle
            .available_monitors()
            .ok()?
            .iter()
            .map(|monitor| Screen {
                origin: Point { x: monitor.position().x, y: monitor.position().y },
                size: (monitor.size().width, monitor.size().height),
            })
            .collect();
        screens
            .iter()
            .find(|screen| screen.holds(tibia.client_origin, tibia.client_size))
            .or(screens.first())
            .copied()
    }

    pub fn editor_info(&self) -> Option<EditorInfo> {
        let screen = lock(&self.live).editor?;
        let tibia = find_tibia()?;
        let state = lock(&self.state);
        let preset = state.active_preset()?;
        Some(EditorInfo {
            screen,
            tibia: Rect {
                x: tibia.client_origin.x,
                y: tibia.client_origin.y,
                w: tibia.client_size.0,
                h: tibia.client_size.1,
            },
            preset_id: preset.id.clone(),
            areas: preset
                .areas
                .iter()
                .filter(|area| area.position.is_some_and(|at| screen.holds(at, area.size())))
                .cloned()
                .collect(),
        })
    }

    /// Keeps a mirror the player captured and placed. `captured` is on the
    /// screen, like `at`. Returns the new area's id.
    pub fn place_area(
        &self,
        name: &str,
        captured: Rect,
        size: (u32, u32),
        at: Point,
    ) -> Result<String, String> {
        let crop = self.crop_of(captured)?;
        let id = {
            let mut state = lock(&self.state);
            state.ensure_one_preset();
            let preset = state.active.clone().ok_or("Não há preset ativo.")?;
            lock(&self.history).remember(&state);
            state
                .place_area(&preset, name, crop, size, at)
                .map_err(|error| error.to_string())?
        };
        self.changed();
        Ok(id)
    }

    /// Captures an area again: a new crop in the same place.
    pub fn recapture(&self, area_id: &str, captured: Rect, size: (u32, u32)) -> Result<(), String> {
        let crop = self.crop_of(captured)?;
        {
            let mut state = lock(&self.state);
            let preset = state.active.clone().ok_or("Não há preset ativo.")?;
            lock(&self.history).remember(&state);
            let change = AreaChange { crop: Some(crop), size: Some(size), ..Default::default() };
            state
                .change_area(&preset, area_id, change)
                .map_err(|error| error.to_string())?;
        }
        self.changed();
        Ok(())
    }

    fn crop_of(&self, captured: Rect) -> Result<Rect, String> {
        let tibia = find_tibia().ok_or("O Tibia foi fechado. Abra de novo e refaça o mirror.")?;
        crop_from_screen(captured, tibia.client_origin, tibia.client_size)
            .ok_or_else(|| "Capture uma área dentro da janela do Tibia.".to_string())
    }

    fn changed(&self) {
        self.save();
        self.sync();
        self.emit();
    }

    /// Shows these crops inside one of our windows and takes away the ones
    /// not in the list. DWM draws them; the page only says where.
    pub fn draw(&self, window: &WebviewWindow, drawings: Vec<Drawing>) {
        let mut live = lock(&self.live);
        let (Some(tibia), Some(ours)) = (live.tibia, hwnd_of(window)) else {
            return;
        };
        let drawn = live.drawn.entry(window.label().to_string()).or_default();
        drawn.retain(|key, _| drawings.iter().any(|drawing| &drawing.key == key));
        for Drawing { key, crop, dest } in drawings {
            if !drawn.contains_key(&key) {
                match Thumbnail::attach(ours, tibia) {
                    Ok(thumb) => {
                        drawn.insert(key.clone(), thumb);
                    }
                    Err(error) => {
                        log::warn!("crop {key}: {error}");
                        continue;
                    }
                }
            }
            let failed = drawn.get(&key).is_some_and(|thumb| thumb.show_at(crop, dest).is_err());
            if failed {
                drawn.remove(&key);
            }
        }
    }
}

/// The frame around the crop: the drag handle while unlocked, else the
/// colour the player picked.
fn frame(locked: bool, area: &Area) -> u32 {
    if !locked {
        DRAG_FRAME
    } else if area.color.is_some() {
        COLOR_FRAME
    } else {
        0
    }
}

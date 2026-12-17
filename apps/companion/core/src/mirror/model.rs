//! The data of mirrors and presets, and the rules for changing it.
//!
//! Pure: no files, no window handles. Every rule the app follows for areas
//! and presets lives here so it can be tested without the desktop shell.

use serde::{Deserialize, Serialize};

pub const MAX_AREAS: usize = 20;
pub const MAX_PRESETS: usize = 20;
/// Smallest crop side in pixels. An equipment slot is about 32.
pub const MIN_SIDE: u32 = 8;
pub const MAX_SIDE: u32 = 2000;
pub const MAX_SCALE: u8 = 3;
pub const MAX_NAME: usize = 40;
/// Largest side of a mirror window the player resizes by hand.
pub const MAX_WINDOW_SIDE: u32 = 4000;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub w: u32,
    pub h: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Point {
    pub x: i32,
    pub y: i32,
}

/// One cropped area of the Tibia window and the floating window showing it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Area {
    pub id: String,
    pub name: String,
    /// In pixels of the Tibia window's client area (its top left is 0, 0), so
    /// it keeps meaning when the window is moved.
    pub crop: Rect,
    /// 1, 2 or 3 times the crop.
    pub scale: u8,
    /// The window size the player dragged it to, in physical pixels. When
    /// set it wins over `scale`; picking a scale clears it.
    #[serde(default)]
    pub size: Option<(u32, u32)>,
    /// Where the mirror window sits on the screen. None: the app places it.
    pub position: Option<Point>,
    /// The border the player picked, "#rrggbb". None: no border.
    #[serde(default)]
    pub color: Option<String>,
    /// Kept in the preset but not shown.
    #[serde(default)]
    pub hidden: bool,
}

/// What to change in an area; `None` keeps what it has.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AreaChange {
    pub name: Option<String>,
    pub crop: Option<Rect>,
    pub size: Option<(u32, u32)>,
    pub position: Option<Point>,
    /// An empty text removes the border.
    pub color: Option<String>,
    pub hidden: Option<bool>,
}

impl Area {
    /// The mirror window's size in pixels.
    pub fn size(&self) -> (u32, u32) {
        if let Some(size) = self.size {
            return size;
        }
        let scale = u32::from(self.scale);
        (self.crop.w * scale, self.crop.h * scale)
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub id: String,
    pub name: String,
    /// A global hotkey that activates this preset, such as "Ctrl+Alt+1".
    pub hotkey: Option<String>,
    pub areas: Vec<Area>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Mirrors {
    pub presets: Vec<Preset>,
    pub active: Option<String>,
    /// Mirror windows ignore moves and resizes.
    pub locked: bool,
    /// Every mirror is hidden.
    pub hidden: bool,
    next_id: u64,
}

impl Default for Mirrors {
    fn default() -> Self {
        Self {
            presets: Vec::new(),
            active: None,
            locked: false,
            hidden: false,
            next_id: 1,
        }
    }
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum MirrorError {
    #[error("Dê um nome com até {MAX_NAME} letras.")]
    BadName,
    #[error("O recorte deve ter entre {MIN_SIDE} e {MAX_SIDE} pixels de lado.")]
    BadCrop,
    #[error("Use um tamanho de 1x a {MAX_SCALE}x.")]
    BadScale,
    #[error("Um preset aceita até {MAX_AREAS} áreas.")]
    TooManyAreas,
    #[error("Você pode ter até {MAX_PRESETS} presets.")]
    TooManyPresets,
    #[error("Esse preset não existe mais.")]
    NoPreset,
    #[error("Essa área não existe mais.")]
    NoArea,
    #[error("Essa cor não existe.")]
    BadColor,
    #[error("Já existe um preset com esse nome.")]
    DuplicateName,
}

fn clean_name(name: &str) -> Result<String, MirrorError> {
    let name = name.trim();
    if name.is_empty() || name.chars().count() > MAX_NAME {
        return Err(MirrorError::BadName);
    }
    Ok(name.to_string())
}

fn check_crop(crop: Rect) -> Result<(), MirrorError> {
    let ok = |side: u32| (MIN_SIDE..=MAX_SIDE).contains(&side);
    if ok(crop.w) && ok(crop.h) && crop.x >= 0 && crop.y >= 0 {
        Ok(())
    } else {
        Err(MirrorError::BadCrop)
    }
}

/// "#rrggbb", or None for an empty text.
fn clean_color(color: &str) -> Result<Option<String>, MirrorError> {
    if color.is_empty() {
        return Ok(None);
    }
    let hex = color.strip_prefix('#').ok_or(MirrorError::BadColor)?;
    if hex.len() == 6 && hex.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        Ok(Some(color.to_ascii_lowercase()))
    } else {
        Err(MirrorError::BadColor)
    }
}

fn clamp_size(size: (u32, u32)) -> (u32, u32) {
    (
        size.0.clamp(MIN_SIDE, MAX_WINDOW_SIDE),
        size.1.clamp(MIN_SIDE, MAX_WINDOW_SIDE),
    )
}

fn check_scale(scale: u8) -> Result<(), MirrorError> {
    if (1..=MAX_SCALE).contains(&scale) {
        Ok(())
    } else {
        Err(MirrorError::BadScale)
    }
}

impl Mirrors {
    fn take_id(&mut self, prefix: &str) -> String {
        let id = format!("{prefix}{}", self.next_id);
        self.next_id += 1;
        id
    }

    fn preset_mut(&mut self, id: &str) -> Result<&mut Preset, MirrorError> {
        self.presets
            .iter_mut()
            .find(|preset| preset.id == id)
            .ok_or(MirrorError::NoPreset)
    }

    pub fn active_preset(&self) -> Option<&Preset> {
        let id = self.active.as_ref()?;
        self.presets.iter().find(|preset| &preset.id == id)
    }

    /// The first run has no preset; this gives the player one to draw in.
    pub fn ensure_one_preset(&mut self) {
        if self.presets.is_empty() {
            let _ = self.create_preset("Padrão");
        } else if self.active_preset().is_none() {
            self.active = self.presets.first().map(|preset| preset.id.clone());
        }
    }

    pub fn create_preset(&mut self, name: &str) -> Result<String, MirrorError> {
        let name = clean_name(name)?;
        if self.presets.len() >= MAX_PRESETS {
            return Err(MirrorError::TooManyPresets);
        }
        if self.presets.iter().any(|preset| preset.name.eq_ignore_ascii_case(&name)) {
            return Err(MirrorError::DuplicateName);
        }
        let id = self.take_id("p");
        self.presets.push(Preset {
            id: id.clone(),
            name,
            hotkey: None,
            areas: Vec::new(),
        });
        if self.active.is_none() {
            self.active = Some(id.clone());
        }
        Ok(id)
    }

    pub fn rename_preset(&mut self, id: &str, name: &str) -> Result<(), MirrorError> {
        let name = clean_name(name)?;
        if self
            .presets
            .iter()
            .any(|preset| preset.id != id && preset.name.eq_ignore_ascii_case(&name))
        {
            return Err(MirrorError::DuplicateName);
        }
        self.preset_mut(id)?.name = name;
        Ok(())
    }

    /// A copy with fresh ids, named "<name> (cópia)".
    pub fn duplicate_preset(&mut self, id: &str) -> Result<String, MirrorError> {
        if self.presets.len() >= MAX_PRESETS {
            return Err(MirrorError::TooManyPresets);
        }
        let source = self
            .presets
            .iter()
            .find(|preset| preset.id == id)
            .cloned()
            .ok_or(MirrorError::NoPreset)?;
        let mut name = format!("{} (cópia)", source.name);
        name.truncate(name.char_indices().nth(MAX_NAME).map_or(name.len(), |(at, _)| at));
        let mut copy = source;
        let new_id = self.take_id("p");
        copy.id = new_id.clone();
        copy.hotkey = None;
        let mut n = 2;
        let base = name.clone();
        while self.presets.iter().any(|preset| preset.name.eq_ignore_ascii_case(&name)) {
            name = format!("{base} {n}");
            n += 1;
        }
        copy.name = name;
        for area in &mut copy.areas {
            area.id = self.take_id("a");
        }
        self.presets.push(copy);
        Ok(new_id)
    }

    /// Removes a preset. The active one moves to the first that is left.
    pub fn delete_preset(&mut self, id: &str) -> Result<(), MirrorError> {
        let before = self.presets.len();
        self.presets.retain(|preset| preset.id != id);
        if self.presets.len() == before {
            return Err(MirrorError::NoPreset);
        }
        if self.active.as_deref() == Some(id) {
            self.active = self.presets.first().map(|preset| preset.id.clone());
        }
        Ok(())
    }

    pub fn set_active(&mut self, id: &str) -> Result<(), MirrorError> {
        if !self.presets.iter().any(|preset| preset.id == id) {
            return Err(MirrorError::NoPreset);
        }
        self.active = Some(id.to_string());
        Ok(())
    }

    /// The preset after the active one, wrapping around. None with fewer than
    /// two presets, since there is nothing to switch to.
    pub fn next_preset_id(&self) -> Option<String> {
        if self.presets.len() < 2 {
            return None;
        }
        let at = self
            .presets
            .iter()
            .position(|preset| Some(&preset.id) == self.active.as_ref())
            .unwrap_or(self.presets.len() - 1);
        Some(self.presets[(at + 1) % self.presets.len()].id.clone())
    }

    pub fn set_hotkey(&mut self, id: &str, hotkey: Option<String>) -> Result<(), MirrorError> {
        let hotkey = hotkey
            .map(|key| key.trim().to_string())
            .filter(|key| !key.is_empty());
        self.preset_mut(id)?.hotkey = hotkey;
        Ok(())
    }

    pub fn add_area(
        &mut self,
        preset_id: &str,
        name: &str,
        crop: Rect,
        scale: u8,
    ) -> Result<String, MirrorError> {
        let name = clean_name(name)?;
        check_crop(crop)?;
        check_scale(scale)?;
        let id = self.take_id("a");
        let preset = self.preset_mut(preset_id)?;
        if preset.areas.len() >= MAX_AREAS {
            return Err(MirrorError::TooManyAreas);
        }
        preset.areas.push(Area {
            id: id.clone(),
            name,
            crop,
            scale,
            size: None,
            position: None,
            color: None,
            hidden: false,
        });
        Ok(id)
    }

    /// Adds the area the player captured and placed in the editor: a crop,
    /// the window size and where it goes on the screen.
    pub fn place_area(
        &mut self,
        preset_id: &str,
        name: &str,
        crop: Rect,
        size: (u32, u32),
        position: Point,
    ) -> Result<String, MirrorError> {
        let id = self.add_area(preset_id, name, crop, 1)?;
        self.resize_area(preset_id, &id, size)?;
        self.move_area(preset_id, &id, position)?;
        Ok(id)
    }

    /// Changes what is given in `change` and keeps the rest. Nothing changes
    /// when any part of it is refused.
    pub fn change_area(
        &mut self,
        preset_id: &str,
        area_id: &str,
        change: AreaChange,
    ) -> Result<(), MirrorError> {
        let name = change.name.as_deref().map(clean_name).transpose()?;
        if let Some(crop) = change.crop {
            check_crop(crop)?;
        }
        let color = change.color.map(|color| clean_color(&color)).transpose()?;
        let area = self
            .preset_mut(preset_id)?
            .areas
            .iter_mut()
            .find(|area| area.id == area_id)
            .ok_or(MirrorError::NoArea)?;
        if let Some(name) = name {
            area.name = name;
        }
        if let Some(crop) = change.crop {
            area.crop = crop;
        }
        if let Some(size) = change.size {
            area.size = Some(clamp_size(size));
        }
        if let Some(position) = change.position {
            area.position = Some(position);
        }
        if let Some(color) = color {
            area.color = color;
        }
        if let Some(hidden) = change.hidden {
            area.hidden = hidden;
        }
        Ok(())
    }

    /// The player resized a mirror window by hand. Clamped to what a window
    /// can be. Returns the size kept.
    pub fn resize_area(
        &mut self,
        preset_id: &str,
        area_id: &str,
        size: (u32, u32),
    ) -> Result<(u32, u32), MirrorError> {
        let size = clamp_size(size);
        let area = self
            .preset_mut(preset_id)?
            .areas
            .iter_mut()
            .find(|area| area.id == area_id)
            .ok_or(MirrorError::NoArea)?;
        area.size = Some(size);
        Ok(size)
    }

    pub fn move_area(
        &mut self,
        preset_id: &str,
        area_id: &str,
        position: Point,
    ) -> Result<(), MirrorError> {
        self.preset_mut(preset_id)?
            .areas
            .iter_mut()
            .find(|area| area.id == area_id)
            .ok_or(MirrorError::NoArea)?
            .position = Some(position);
        Ok(())
    }

    pub fn remove_area(&mut self, preset_id: &str, area_id: &str) -> Result<(), MirrorError> {
        let preset = self.preset_mut(preset_id)?;
        let before = preset.areas.len();
        preset.areas.retain(|area| area.id != area_id);
        if preset.areas.len() == before {
            return Err(MirrorError::NoArea);
        }
        Ok(())
    }
}

/// The steps the player can undo, newest last.
#[derive(Default)]
pub struct History(Vec<Vec<Preset>>);

impl History {
    const MAX: usize = 40;

    /// Remembers how the presets are before a change.
    pub fn remember(&mut self, mirrors: &Mirrors) {
        if self.0.last() == Some(&mirrors.presets) {
            return;
        }
        if self.0.len() == Self::MAX {
            self.0.remove(0);
        }
        self.0.push(mirrors.presets.clone());
    }

    /// Puts the presets back as they were before the last change. Returns
    /// whether there was one. Ids keep counting, so a new area never takes
    /// the id of one that comes back.
    pub fn undo(&mut self, mirrors: &mut Mirrors) -> bool {
        while let Some(presets) = self.0.pop() {
            if presets != mirrors.presets {
                mirrors.presets = presets;
                if mirrors.active_preset().is_none() {
                    mirrors.active = mirrors.presets.first().map(|preset| preset.id.clone());
                }
                return true;
            }
        }
        false
    }
}

/// A rectangle drawn on the screen, as the crop of the Tibia window's client
/// area at `client_origin`. Clamped to the client size; None when nothing
/// usable is left (drawn outside the window, or smaller than a slot).
pub fn crop_from_screen(
    drawn: Rect,
    client_origin: Point,
    client_size: (u32, u32),
) -> Option<Rect> {
    let left = (drawn.x - client_origin.x).max(0);
    let top = (drawn.y - client_origin.y).max(0);
    let right = (drawn.x - client_origin.x + drawn.w as i32).min(client_size.0 as i32);
    let bottom = (drawn.y - client_origin.y + drawn.h as i32).min(client_size.1 as i32);
    if right <= left || bottom <= top {
        return None;
    }
    let crop = Rect {
        x: left,
        y: top,
        w: (right - left) as u32,
        h: (bottom - top) as u32,
    };
    check_crop(crop).ok().map(|()| crop)
}

/// The screen the editor covers, in physical pixels.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct Screen {
    pub origin: Point,
    pub size: (u32, u32),
}

impl Screen {
    /// Whether the middle of a rectangle is on this screen. Mirrors that are
    /// not stay as windows of their own while the editor is open.
    pub fn holds(&self, at: Point, size: (u32, u32)) -> bool {
        let x = i64::from(at.x) + i64::from(size.0 / 2) - i64::from(self.origin.x);
        let y = i64::from(at.y) + i64::from(size.1 / 2) - i64::from(self.origin.y);
        (0..i64::from(self.size.0)).contains(&x) && (0..i64::from(self.size.1)).contains(&y)
    }
}

/// Where a mirror window opens when it has no saved position: a row along the
/// top of the screen, left to right, wrapping when a row is full.
pub fn default_position(index: usize, sizes: &[(u32, u32)], screen_width: u32) -> Point {
    const GAP: i32 = 12;
    const MARGIN: i32 = 24;
    let mut x = MARGIN;
    let mut y = MARGIN;
    let mut row_height = 0;
    for (at, (w, h)) in sizes.iter().enumerate() {
        let (w, h) = (*w as i32, *h as i32);
        if x + w > screen_width as i32 - MARGIN && x > MARGIN {
            x = MARGIN;
            y += row_height + GAP;
            row_height = 0;
        }
        if at == index {
            return Point { x, y };
        }
        x += w + GAP;
        row_height = row_height.max(h);
    }
    Point { x: MARGIN, y: MARGIN }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn slot() -> Rect {
        Rect { x: 1154, y: 268, w: 36, h: 36 }
    }

    fn with_preset() -> (Mirrors, String) {
        let mut mirrors = Mirrors::default();
        let id = mirrors.create_preset("Hunt EK").unwrap();
        (mirrors, id)
    }

    #[test]
    fn the_first_preset_becomes_active() {
        let (mirrors, id) = with_preset();
        assert_eq!(mirrors.active.as_deref(), Some(id.as_str()));
        assert_eq!(mirrors.active_preset().unwrap().name, "Hunt EK");
    }

    #[test]
    fn an_empty_start_gets_one_preset_to_draw_in() {
        let mut mirrors = Mirrors::default();
        mirrors.ensure_one_preset();
        assert_eq!(mirrors.presets.len(), 1);
        assert!(mirrors.active_preset().is_some());
        mirrors.ensure_one_preset();
        assert_eq!(mirrors.presets.len(), 1);
    }

    #[test]
    fn an_area_as_small_as_a_slot_is_accepted_and_sized_by_its_scale() {
        let (mut mirrors, preset) = with_preset();
        let id = mirrors.add_area(&preset, "Colar", slot(), 2).unwrap();
        let area = &mirrors.active_preset().unwrap().areas[0];
        assert_eq!(area.id, id);
        assert_eq!(area.size(), (72, 72));
    }

    #[test]
    fn a_size_dragged_by_hand_wins_over_the_scale() {
        let (mut mirrors, preset) = with_preset();
        let id = mirrors.add_area(&preset, "Colar", slot(), 2).unwrap();
        assert_eq!(mirrors.resize_area(&preset, &id, (90, 41)), Ok((90, 41)));
        assert_eq!(mirrors.active_preset().unwrap().areas[0].size(), (90, 41));
        assert_eq!(
            mirrors.resize_area(&preset, &id, (1, 9999)),
            Ok((MIN_SIDE, MAX_WINDOW_SIDE))
        );
        assert_eq!(mirrors.resize_area(&preset, "nope", (50, 50)), Err(MirrorError::NoArea));
    }

    #[test]
    fn areas_saved_before_free_sizes_still_load() {
        let json = r#"{"id":"a1","name":"Colar","crop":{"x":0,"y":0,"w":36,"h":36},"scale":2,"position":null}"#;
        let area: Area = serde_json::from_str(json).unwrap();
        assert_eq!(area.size, None);
        assert_eq!(area.size(), (72, 72));
    }

    #[test]
    fn crops_scales_and_names_outside_the_limits_are_refused() {
        let (mut mirrors, preset) = with_preset();
        let tiny = Rect { w: MIN_SIDE - 1, ..slot() };
        let huge = Rect { h: MAX_SIDE + 1, ..slot() };
        let negative = Rect { x: -1, ..slot() };
        assert_eq!(mirrors.add_area(&preset, "x", tiny, 1), Err(MirrorError::BadCrop));
        assert_eq!(mirrors.add_area(&preset, "x", huge, 1), Err(MirrorError::BadCrop));
        assert_eq!(mirrors.add_area(&preset, "x", negative, 1), Err(MirrorError::BadCrop));
        assert_eq!(mirrors.add_area(&preset, "x", slot(), 0), Err(MirrorError::BadScale));
        assert_eq!(mirrors.add_area(&preset, "x", slot(), 4), Err(MirrorError::BadScale));
        assert_eq!(mirrors.add_area(&preset, "  ", slot(), 1), Err(MirrorError::BadName));
        let long = "n".repeat(MAX_NAME + 1);
        assert_eq!(mirrors.add_area(&preset, &long, slot(), 1), Err(MirrorError::BadName));
        assert!(mirrors.active_preset().unwrap().areas.is_empty());
    }

    #[test]
    fn a_preset_holds_at_most_twenty_areas() {
        let (mut mirrors, preset) = with_preset();
        for n in 0..MAX_AREAS {
            mirrors.add_area(&preset, &format!("a{n}"), slot(), 1).unwrap();
        }
        assert_eq!(
            mirrors.add_area(&preset, "extra", slot(), 1),
            Err(MirrorError::TooManyAreas)
        );
    }

    #[test]
    fn preset_names_are_unique_ignoring_case() {
        let (mut mirrors, _) = with_preset();
        assert_eq!(mirrors.create_preset("hunt ek"), Err(MirrorError::DuplicateName));
        let boss = mirrors.create_preset("Boss").unwrap();
        assert_eq!(mirrors.rename_preset(&boss, "HUNT EK"), Err(MirrorError::DuplicateName));
        assert_eq!(mirrors.rename_preset(&boss, "Boss"), Ok(()));
        mirrors.rename_preset(&boss, "Boss de terça").unwrap();
    }

    #[test]
    fn a_duplicate_has_its_own_ids_a_free_name_and_no_hotkey() {
        let (mut mirrors, preset) = with_preset();
        mirrors.add_area(&preset, "Colar", slot(), 2).unwrap();
        mirrors.set_hotkey(&preset, Some("Ctrl+Alt+1".into())).unwrap();
        let copy = mirrors.duplicate_preset(&preset).unwrap();
        let second = mirrors.duplicate_preset(&preset).unwrap();
        let find = |id: &str| mirrors.presets.iter().find(|p| p.id == id).unwrap();
        assert_eq!(find(&copy).name, "Hunt EK (cópia)");
        assert_eq!(find(&second).name, "Hunt EK (cópia) 2");
        assert_eq!(find(&copy).hotkey, None);
        assert_ne!(find(&copy).areas[0].id, find(&preset).areas[0].id);
        assert_eq!(find(&copy).areas[0].crop, slot());
    }

    #[test]
    fn deleting_the_active_preset_activates_the_first_left() {
        let (mut mirrors, hunt) = with_preset();
        let boss = mirrors.create_preset("Boss").unwrap();
        mirrors.set_active(&boss).unwrap();
        mirrors.delete_preset(&boss).unwrap();
        assert_eq!(mirrors.active.as_deref(), Some(hunt.as_str()));
        mirrors.delete_preset(&hunt).unwrap();
        assert_eq!(mirrors.active, None);
        assert_eq!(mirrors.delete_preset("nope"), Err(MirrorError::NoPreset));
        assert_eq!(mirrors.set_active("nope"), Err(MirrorError::NoPreset));
    }

    #[test]
    fn editing_and_moving_an_area_changes_only_what_was_given() {
        let (mut mirrors, preset) = with_preset();
        let area = mirrors.add_area(&preset, "Colar", slot(), 1).unwrap();
        let change = AreaChange {
            name: Some("Amuleto".into()),
            size: Some((90, 90)),
            color: Some("#8C8DFF".into()),
            ..Default::default()
        };
        mirrors.change_area(&preset, &area, change).unwrap();
        mirrors.move_area(&preset, &area, Point { x: 40, y: 50 }).unwrap();
        let area = mirrors.active_preset().unwrap().areas[0].clone();
        assert_eq!((area.name.as_str(), area.size(), area.crop), ("Amuleto", (90, 90), slot()));
        assert_eq!(area.color.as_deref(), Some("#8c8dff"));
        assert!(!area.hidden);
        assert_eq!(area.position, Some(Point { x: 40, y: 50 }));
        assert_eq!(
            mirrors.change_area(&preset, "nope", AreaChange::default()),
            Err(MirrorError::NoArea)
        );
        // A refused part leaves the whole area as it was.
        let refused = AreaChange {
            name: Some("Outro".into()),
            crop: Some(Rect { w: 1, ..slot() }),
            ..Default::default()
        };
        assert_eq!(mirrors.change_area(&preset, &area.id, refused), Err(MirrorError::BadCrop));
        let bad_color = AreaChange { color: Some("red;".into()), ..Default::default() };
        assert_eq!(mirrors.change_area(&preset, &area.id, bad_color), Err(MirrorError::BadColor));
        assert_eq!(mirrors.active_preset().unwrap().areas[0], area);
        let clear = AreaChange { color: Some(String::new()), hidden: Some(true), ..Default::default() };
        mirrors.change_area(&preset, &area.id, clear).unwrap();
        let changed = mirrors.active_preset().unwrap().areas[0].clone();
        assert_eq!((changed.color, changed.hidden), (None, true));
        mirrors.remove_area(&preset, &area.id).unwrap();
        assert!(mirrors.active_preset().unwrap().areas.is_empty());
    }

    #[test]
    fn a_placed_area_keeps_the_size_and_place_the_player_gave_it() {
        let (mut mirrors, preset) = with_preset();
        let at = Point { x: -300, y: 12 };
        mirrors.place_area(&preset, "Colar", slot(), (108, 108), at).unwrap();
        let area = &mirrors.active_preset().unwrap().areas[0];
        assert_eq!((area.size(), area.position), ((108, 108), Some(at)));
    }

    #[test]
    fn undo_brings_back_a_removed_area_and_skips_steps_that_changed_nothing() {
        let (mut mirrors, preset) = with_preset();
        let mut history = History::default();
        assert!(!history.undo(&mut mirrors));
        let colar = mirrors.add_area(&preset, "Colar", slot(), 2).unwrap();
        history.remember(&mirrors);
        mirrors.remove_area(&preset, &colar).unwrap();
        // Remembered, then nothing changed: undo goes straight to the removal.
        history.remember(&mirrors);
        assert!(history.undo(&mut mirrors));
        assert_eq!(mirrors.active_preset().unwrap().areas[0].id, colar);
        // A new area never reuses an id that came back.
        let anel = mirrors.add_area(&preset, "Anel", slot(), 2).unwrap();
        assert_ne!(anel, colar);
        assert!(!history.undo(&mut mirrors));
    }

    #[test]
    fn undoing_a_deleted_preset_keeps_one_active() {
        let (mut mirrors, hunt) = with_preset();
        let mut history = History::default();
        history.remember(&mirrors);
        let boss = mirrors.create_preset("Boss").unwrap();
        mirrors.set_active(&boss).unwrap();
        assert!(history.undo(&mut mirrors));
        assert_eq!(mirrors.active.as_deref(), Some(hunt.as_str()));
    }

    #[test]
    fn the_next_preset_wraps_around_and_needs_two() {
        let (mut mirrors, hunt) = with_preset();
        assert_eq!(mirrors.next_preset_id(), None);
        let boss = mirrors.create_preset("Boss").unwrap();
        let stream = mirrors.create_preset("Stream").unwrap();
        assert_eq!(mirrors.next_preset_id().as_deref(), Some(boss.as_str()));
        mirrors.set_active(&boss).unwrap();
        assert_eq!(mirrors.next_preset_id().as_deref(), Some(stream.as_str()));
        mirrors.set_active(&stream).unwrap();
        assert_eq!(mirrors.next_preset_id().as_deref(), Some(hunt.as_str()));
    }

    #[test]
    fn an_empty_hotkey_clears_it() {
        let (mut mirrors, preset) = with_preset();
        mirrors.set_hotkey(&preset, Some(" Ctrl+1 ".into())).unwrap();
        assert_eq!(mirrors.presets[0].hotkey.as_deref(), Some("Ctrl+1"));
        mirrors.set_hotkey(&preset, Some("  ".into())).unwrap();
        assert_eq!(mirrors.presets[0].hotkey, None);
    }

    #[test]
    fn a_drawn_rectangle_becomes_a_crop_of_the_client_area() {
        let origin = Point { x: 100, y: 50 };
        let drawn = Rect { x: 1254, y: 318, w: 36, h: 36 };
        assert_eq!(
            crop_from_screen(drawn, origin, (1400, 800)),
            Some(Rect { x: 1154, y: 268, w: 36, h: 36 })
        );
    }

    #[test]
    fn a_drawn_rectangle_is_clamped_to_the_window_or_dropped() {
        let origin = Point { x: 100, y: 50 };
        // Hangs over the left and top edges: only the part inside is kept.
        let over = Rect { x: 80, y: 30, w: 60, h: 60 };
        assert_eq!(
            crop_from_screen(over, origin, (1400, 800)),
            Some(Rect { x: 0, y: 0, w: 40, h: 40 })
        );
        // Entirely outside the window.
        let outside = Rect { x: 5000, y: 5000, w: 40, h: 40 };
        assert_eq!(crop_from_screen(outside, origin, (1400, 800)), None);
        // What is left is smaller than a slot.
        let sliver = Rect { x: 95, y: 200, w: 10, h: 40 };
        assert_eq!(crop_from_screen(sliver, origin, (1400, 800)), None);
    }

    #[test]
    fn a_mirror_belongs_to_the_screen_its_middle_is_on() {
        let left = Screen { origin: Point { x: -1920, y: 0 }, size: (1920, 1080) };
        let main = Screen { origin: Point { x: 0, y: 0 }, size: (2560, 1440) };
        let straddling = Point { x: -20, y: 100 };
        assert!(main.holds(straddling, (72, 72)));
        assert!(!left.holds(straddling, (72, 72)));
        assert!(left.holds(Point { x: -1920, y: 0 }, (72, 72)));
        assert!(!main.holds(Point { x: 100, y: 1430 }, (72, 72)));
    }

    #[test]
    fn new_mirrors_open_in_a_row_that_wraps() {
        let sizes = vec![(72, 72), (72, 72), (400, 40)];
        assert_eq!(default_position(0, &sizes, 1000), Point { x: 24, y: 24 });
        assert_eq!(default_position(1, &sizes, 1000), Point { x: 108, y: 24 });
        assert_eq!(default_position(2, &sizes, 1000), Point { x: 192, y: 24 });
        let narrow = default_position(2, &sizes, 300);
        assert_eq!(narrow, Point { x: 24, y: 108 });
    }

    #[test]
    fn mirrors_survive_json_and_ignore_unknown_fields() {
        let (mut mirrors, preset) = with_preset();
        mirrors.add_area(&preset, "Colar", slot(), 2).unwrap();
        let json = serde_json::to_string(&mirrors).unwrap();
        let back: Mirrors = serde_json::from_str(&json).unwrap();
        assert_eq!(back, mirrors);
        let partial: Mirrors = serde_json::from_str(r#"{"locked":true}"#).unwrap();
        assert!(partial.locked && partial.presets.is_empty());
        // Ids keep counting after a reload, so a new one never repeats.
        let mut back = back;
        let again = back.add_area(&preset, "Anel", slot(), 1).unwrap();
        assert!(back.presets[0].areas.iter().filter(|a| a.id == again).count() == 1);
    }
}

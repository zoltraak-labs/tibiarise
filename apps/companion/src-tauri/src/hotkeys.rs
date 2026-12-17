//! Global hotkeys: Snap, Snap with an area, hide/show every mirror, the mirror
//! editor, one per preset and one per timer.
//!
//! A hotkey with no Ctrl or Alt ("5", "F9") only counts while Tibia is the
//! window in front, so a timer can share the key of its spell and writing in
//! another program starts nothing.
//!
//! On Windows they are watched with a low-level keyboard listener
//! (`WH_KEYBOARD_LL`) that only looks at key presses and always hands every
//! key on, so the same key still reaches Tibia or any other program: `M` can
//! switch a mirror preset and the Tibia hotkey on `M` still runs. The older
//! `RegisterHotKey` swallowed the combination. We never change, block or send
//! a key. Elsewhere the global-shortcut plugin registers them.

use std::str::FromStr;
use std::sync::Arc;
use std::thread;
use std::time::SystemTime;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
#[cfg(not(windows))]
use tauri_plugin_global_shortcut::GlobalShortcutExt;
use tauri_plugin_global_shortcut::{Modifiers, Shortcut, ShortcutState};
use tibiarise_companion_core::mirror::thumbnail::tibia_focused;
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
                // The handler runs on the main thread, where opening a
                // window (a mirror, the snip view) deadlocks on Windows.
                let app = app.clone();
                let shortcut = *shortcut;
                thread::spawn(move || pressed(&app, &shortcut));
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

/// A key on its own, or with Shift: one the player also types with.
fn is_plain(shortcut: &Shortcut) -> bool {
    !shortcut
        .mods
        .intersects(Modifiers::CONTROL | Modifiers::ALT | Modifiers::SUPER)
}

fn report(app: &AppHandle, result: SnapResult) {
    toast::show(app, result.ok, &result.message);
    let _ = app.emit("snap-result", result);
}

fn pressed(app: &AppHandle, shortcut: &Shortcut) {
    if is_plain(shortcut) && !tibia_focused() {
        return;
    }
    let Some(companion) = app.try_state::<Arc<Companion>>() else {
        return;
    };
    let (snap_key, region_key, mirrors_key, editor_key, folder) = {
        let inner = companion.lock();
        (
            inner.settings.snap_hotkey.clone(),
            inner.settings.snap_region_hotkey.clone(),
            inner.settings.mirrors_hotkey.clone(),
            inner.settings.editor_hotkey.clone(),
            inner.folder.clone(),
        )
    };
    let pressed_at = SystemTime::now();

    if is(&snap_key, shortcut) {
        let result = match snap::snap(folder.as_deref(), pressed_at, snap::DEFAULT_WAIT) {
            Ok(_) => SnapResult { ok: true, message: "Screenshot copiado.".into() },
            Err(error) => SnapResult { ok: false, message: error.to_string() },
        };
        report(app, result);
    } else if is(&region_key, shortcut) {
        let found = match folder.as_deref() {
            Some(folder) => snap::wait_for_screenshot(folder, pressed_at, snap::DEFAULT_WAIT),
            None => Err(snap::SnapError::NoFolder),
        };
        match found {
            Ok(path) => snip::open(app, path),
            Err(error) => report(app, SnapResult { ok: false, message: error.to_string() }),
        }
    } else if is(&mirrors_key, shortcut) {
        if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
            mirrors.toggle_hidden();
        }
    } else if is(&editor_key, shortcut) {
        if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
            if let Err(message) = mirrors.toggle_editor() {
                toast::show(app, false, &message);
            }
        }
    } else {
        let matches = |stored: &str| is(stored, shortcut);
        if let Some(timers) = app.try_state::<Arc<TimersHost>>() {
            if timers.press_where(matches) {
                return;
            }
        }
        if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
            mirrors.activate_where(matches);
        }
    }
}

/// Every hotkey text the app has, in priority order.
fn all_keys(app: &AppHandle) -> Vec<String> {
    let mut keys = Vec::new();
    if let Some(companion) = app.try_state::<Arc<Companion>>() {
        let inner = companion.lock();
        keys.push(inner.settings.snap_hotkey.clone());
        keys.push(inner.settings.snap_region_hotkey.clone());
        keys.push(inner.settings.mirrors_hotkey.clone());
        keys.push(inner.settings.editor_hotkey.clone());
    }
    if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
        keys.extend(mirrors.hotkeys());
    }
    if let Some(timers) = app.try_state::<Arc<TimersHost>>() {
        keys.extend(timers.hotkeys());
    }
    keys
}

/// Starts watching the keyboard. Call once, before the first `refresh`.
pub fn start(app: &AppHandle) {
    #[cfg(windows)]
    listener::start(app);
    #[cfg(not(windows))]
    let _ = app;
}

/// Watches every hotkey again. Returns the ones that cannot be used (an
/// invalid combination, a key we do not know, or a combination another
/// feature already uses).
#[cfg(windows)]
pub fn refresh(app: &AppHandle) -> Vec<String> {
    let mut failed = Vec::new();
    let mut watched: Vec<(u32, Shortcut)> = Vec::new();
    for key in all_keys(app).into_iter().filter(|key| !key.trim().is_empty()) {
        let Some(shortcut) = parse(&key) else {
            failed.push(key);
            continue;
        };
        let Some(vk) = listener::vk_of(shortcut.key) else {
            log::warn!("hotkey {key}: key not supported");
            failed.push(key);
            continue;
        };
        // Two features on one combination: the second one is refused.
        if watched.iter().any(|(_, existing)| *existing == shortcut) {
            failed.push(key);
            continue;
        }
        watched.push((vk, shortcut));
    }
    listener::watch(watched);
    failed
}

/// Registers every hotkey again. Returns the ones the system refused (an
/// invalid combination, or one another program already holds).
#[cfg(not(windows))]
pub fn refresh(app: &AppHandle) -> Vec<String> {
    let keys = all_keys(app);
    let shortcuts = app.global_shortcut();
    let _ = shortcuts.unregister_all();
    let mut failed = Vec::new();
    for key in keys.into_iter().filter(|key| !key.trim().is_empty()) {
        match parse(&key) {
            // Here the system would take the key from every program. Only
            // the Windows listener lets it through.
            Some(shortcut) if is_plain(&shortcut) => {}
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

/// The Windows keyboard listener. It runs on its own thread with a message
/// loop, as `WH_KEYBOARD_LL` requires, and returns from every key quickly:
/// the work a hotkey starts runs on another thread.
#[cfg(windows)]
mod listener {
    use std::collections::HashSet;
    use std::sync::{Mutex, MutexGuard, OnceLock};
    use std::thread;

    use tauri::AppHandle;
    use tauri_plugin_global_shortcut::{Code, Modifiers, Shortcut};
    use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
    use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, GetMessageW, SetWindowsHookExW, KBDLLHOOKSTRUCT, MSG, WH_KEYBOARD_LL,
        WM_KEYDOWN, WM_KEYUP, WM_SYSKEYDOWN, WM_SYSKEYUP,
    };

    static APP: OnceLock<AppHandle> = OnceLock::new();
    static WATCHED: Mutex<Vec<(u32, Shortcut)>> = Mutex::new(Vec::new());
    /// Keys held down now, so holding a key fires its hotkey once.
    static DOWN: Mutex<Option<HashSet<u32>>> = Mutex::new(None);

    fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
        mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub fn watch(shortcuts: Vec<(u32, Shortcut)>) {
        *lock(&WATCHED) = shortcuts;
    }

    pub fn start(app: &AppHandle) {
        if APP.set(app.clone()).is_err() {
            return;
        }
        thread::spawn(|| {
            // SAFETY: the hook procedure is a plain function of this module
            // and this thread keeps a message loop for as long as it lives.
            unsafe {
                if let Err(error) = SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook), None, 0) {
                    log::error!("could not watch hotkeys: {error}");
                    return;
                }
                let mut message = MSG::default();
                while GetMessageW(&mut message, None, 0, 0).as_bool() {}
            }
        });
    }

    fn held(vk: i32) -> bool {
        // SAFETY: a plain read of the key state.
        unsafe { GetAsyncKeyState(vk) < 0 }
    }

    fn modifiers() -> Modifiers {
        let mut mods = Modifiers::empty();
        if held(0x10) {
            mods |= Modifiers::SHIFT;
        }
        if held(0x11) {
            mods |= Modifiers::CONTROL;
        }
        if held(0x12) {
            mods |= Modifiers::ALT;
        }
        if held(0x5B) || held(0x5C) {
            mods |= Modifiers::SUPER;
        }
        mods
    }

    /// Shift, Ctrl, Alt and Windows, generic and left/right.
    fn is_modifier(vk: u32) -> bool {
        matches!(vk, 0x10..=0x12 | 0x5B | 0x5C | 0xA0..=0xA5)
    }

    fn key_down(vk: u32) {
        if is_modifier(vk) {
            return;
        }
        let first = lock(&DOWN).get_or_insert_with(HashSet::new).insert(vk);
        if !first {
            return;
        }
        let mods = modifiers();
        let found = lock(&WATCHED)
            .iter()
            .find(|(key, shortcut)| *key == vk && shortcut.mods == mods)
            .map(|(_, shortcut)| *shortcut);
        if let (Some(shortcut), Some(app)) = (found, APP.get()) {
            let app = app.clone();
            // Doing the work here would stall every key on the PC.
            thread::spawn(move || super::pressed(&app, &shortcut));
        }
    }

    fn key_up(vk: u32) {
        if let Some(down) = lock(&DOWN).as_mut() {
            down.remove(&vk);
        }
    }

    unsafe extern "system" fn hook(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        if code >= 0 {
            // SAFETY: for WH_KEYBOARD_LL, lparam points to a KBDLLHOOKSTRUCT.
            let vk = unsafe { (*(lparam.0 as *const KBDLLHOOKSTRUCT)).vkCode };
            match wparam.0 as u32 {
                WM_KEYDOWN | WM_SYSKEYDOWN => key_down(vk),
                WM_KEYUP | WM_SYSKEYUP => key_up(vk),
                _ => {}
            }
        }
        // Always hand the key on: Tibia gets it as if we were not here.
        unsafe { CallNextHookEx(None, code, wparam, lparam) }
    }

    /// The Windows virtual-key code of a key, as `RegisterHotKey` used it.
    pub fn vk_of(code: Code) -> Option<u32> {
        use Code::*;
        let letters = [
            KeyA, KeyB, KeyC, KeyD, KeyE, KeyF, KeyG, KeyH, KeyI, KeyJ, KeyK, KeyL, KeyM, KeyN,
            KeyO, KeyP, KeyQ, KeyR, KeyS, KeyT, KeyU, KeyV, KeyW, KeyX, KeyY, KeyZ,
        ];
        let digits = [Digit0, Digit1, Digit2, Digit3, Digit4, Digit5, Digit6, Digit7, Digit8, Digit9];
        let numpad = [
            Numpad0, Numpad1, Numpad2, Numpad3, Numpad4, Numpad5, Numpad6, Numpad7, Numpad8,
            Numpad9,
        ];
        let functions = [
            F1, F2, F3, F4, F5, F6, F7, F8, F9, F10, F11, F12, F13, F14, F15, F16, F17, F18, F19,
            F20, F21, F22, F23, F24,
        ];
        for (keys, first) in [
            (&letters[..], 0x41),
            (&digits[..], 0x30),
            (&numpad[..], 0x60),
            (&functions[..], 0x70),
        ] {
            if let Some(at) = keys.iter().position(|key| *key == code) {
                return Some(first + at as u32);
            }
        }
        Some(match code {
            Backspace => 0x08,
            Tab => 0x09,
            Enter | NumpadEnter => 0x0D,
            Pause => 0x13,
            CapsLock => 0x14,
            Escape => 0x1B,
            Space => 0x20,
            PageUp => 0x21,
            PageDown => 0x22,
            End => 0x23,
            Home => 0x24,
            ArrowLeft => 0x25,
            ArrowUp => 0x26,
            ArrowRight => 0x27,
            ArrowDown => 0x28,
            PrintScreen => 0x2C,
            Insert => 0x2D,
            Delete => 0x2E,
            NumpadMultiply => 0x6A,
            NumpadAdd => 0x6B,
            NumpadSubtract => 0x6D,
            NumpadDecimal => 0x6E,
            NumpadDivide => 0x6F,
            NumLock => 0x90,
            ScrollLock => 0x91,
            Semicolon => 0xBA,
            Equal => 0xBB,
            Comma => 0xBC,
            Minus => 0xBD,
            Period => 0xBE,
            Slash => 0xBF,
            Backquote => 0xC0,
            BracketLeft => 0xDB,
            Backslash => 0xDC,
            BracketRight => 0xDD,
            Quote => 0xDE,
            IntlBackslash => 0xE2,
            _ => return None,
        })
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn keys_map_to_their_virtual_key_codes() {
            assert_eq!(vk_of(Code::KeyM), Some(0x4D));
            assert_eq!(vk_of(Code::Digit1), Some(0x31));
            assert_eq!(vk_of(Code::F12), Some(0x7B));
            assert_eq!(vk_of(Code::Numpad5), Some(0x65));
            assert_eq!(vk_of(Code::Minus), Some(0xBD));
        }

        #[test]
        fn modifier_keys_never_fire_on_their_own() {
            assert!(is_modifier(0x11));
            assert!(is_modifier(0xA2));
            assert!(!is_modifier(0x4D));
        }
    }
}

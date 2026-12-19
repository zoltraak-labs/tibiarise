//! Shows a crop of the Tibia window inside one of our own windows.
//!
//! This asks the Windows compositor (DWM) to draw the crop where we say. The
//! image never reaches this program: there is no buffer, no frame callback
//! and nothing to read. We only give DWM a source window, a source rectangle
//! and a destination rectangle. The Tibia process is never opened, hooked or
//! written to; we only list top-level windows and read their title and size,
//! as the taskbar does.

use super::model::{Point, Rect};

/// The Tibia client window, as the compositor and the screen see it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TibiaWindow {
    pub handle: isize,
    /// Top left of the client area on the screen.
    pub client_origin: Point,
    pub client_size: (u32, u32),
}

#[derive(Debug, thiserror::Error)]
pub enum ThumbnailError {
    #[error("Os mirrors só funcionam no Windows.")]
    Unsupported,
    #[error("O Windows recusou o mirror: {0}")]
    Dwm(String),
}

#[cfg(windows)]
mod imp {
    use std::mem::size_of;

    use windows::core::BOOL;
    use windows::Win32::Foundation::{HWND, LPARAM, POINT, RECT};
    use windows::Win32::Graphics::Dwm::{
        DwmRegisterThumbnail, DwmUnregisterThumbnail, DwmUpdateThumbnailProperties,
        DWM_THUMBNAIL_PROPERTIES, DWM_TNP_OPACITY, DWM_TNP_RECTDESTINATION, DWM_TNP_RECTSOURCE,
        DWM_TNP_SOURCECLIENTAREAONLY, DWM_TNP_VISIBLE,
    };
    use windows::Win32::Graphics::Gdi::ClientToScreen;
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetClientRect, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId,
        IsIconic, IsWindowVisible,
    };

    use super::{Point, Rect, ThumbnailError, TibiaWindow};

    /// The client's title is "Tibia" before login and "Tibia - <character>"
    /// after.
    pub fn is_tibia_title(title: &str) -> bool {
        title == "Tibia" || title.starts_with("Tibia - ")
    }

    unsafe extern "system" fn collect(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let found = &mut *(lparam.0 as *mut Vec<HWND>);
        if !IsWindowVisible(hwnd).as_bool() {
            return true.into();
        }
        let mut title = [0u16; 128];
        let len = GetWindowTextW(hwnd, &mut title);
        if len > 0 && is_tibia_title(&String::from_utf16_lossy(&title[..len as usize])) {
            found.push(hwnd);
        }
        true.into()
    }

    pub fn find_tibia() -> Option<TibiaWindow> {
        let mut found: Vec<HWND> = Vec::new();
        // SAFETY: the callback only runs during this call and `found` outlives it.
        unsafe {
            EnumWindows(Some(collect), LPARAM(&mut found as *mut Vec<HWND> as isize)).ok()?;
        }
        found.into_iter().find_map(|hwnd| {
            // SAFETY: plain reads of a window's state through its handle.
            unsafe {
                if IsIconic(hwnd).as_bool() {
                    return None;
                }
                let mut client = RECT::default();
                GetClientRect(hwnd, &mut client).ok()?;
                let mut origin = POINT { x: 0, y: 0 };
                if !ClientToScreen(hwnd, &mut origin).as_bool() {
                    return None;
                }
                let (w, h) = (client.right - client.left, client.bottom - client.top);
                (w > 0 && h > 0).then_some(TibiaWindow {
                    handle: hwnd.0 as isize,
                    client_origin: Point { x: origin.x, y: origin.y },
                    client_size: (w as u32, h as u32),
                })
            }
        })
    }

    /// The titles of every open Tibia window, minimised or not. Party Live
    /// reads the character name from here; it is the same text the taskbar
    /// shows.
    pub fn tibia_titles() -> Vec<String> {
        unsafe extern "system" fn titles(hwnd: HWND, lparam: LPARAM) -> BOOL {
            let found = &mut *(lparam.0 as *mut Vec<String>);
            let mut title = [0u16; 128];
            let len = GetWindowTextW(hwnd, &mut title);
            if len > 0 && IsWindowVisible(hwnd).as_bool() {
                let title = String::from_utf16_lossy(&title[..len as usize]);
                if is_tibia_title(&title) {
                    found.push(title);
                }
            }
            true.into()
        }
        let mut found: Vec<String> = Vec::new();
        // SAFETY: the callback only runs during this call and `found` outlives it.
        unsafe {
            let _ = EnumWindows(Some(titles), LPARAM(&mut found as *mut Vec<String> as isize));
        }
        found
    }

    /// Whether the window in front is the Tibia client or one of ours. The
    /// overlays only show then, so they never sit over a browser or Discord.
    /// Reads the title and the owning process id of that one window, as the
    /// taskbar does; the process itself is never opened.
    pub fn tibia_in_front() -> bool {
        // SAFETY: plain reads of the foreground window's title and owner.
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.0.is_null() {
                return false;
            }
            let mut owner = 0u32;
            GetWindowThreadProcessId(hwnd, Some(&mut owner));
            if owner == std::process::id() {
                return true;
            }
            let mut title = [0u16; 128];
            let len = GetWindowTextW(hwnd, &mut title);
            len > 0 && is_tibia_title(&String::from_utf16_lossy(&title[..len as usize]))
        }
    }

    /// Whether the Tibia client itself is the window in front, not one of
    /// ours. Hotkeys that are a plain key only count then, so writing in
    /// Discord never starts a timer.
    pub fn tibia_focused() -> bool {
        // SAFETY: plain read of the foreground window's title.
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.0.is_null() {
                return false;
            }
            let mut title = [0u16; 128];
            let len = GetWindowTextW(hwnd, &mut title);
            len > 0 && is_tibia_title(&String::from_utf16_lossy(&title[..len as usize]))
        }
    }

    /// One live crop drawn by DWM inside our window. Dropping it removes it.
    pub struct Thumbnail(isize);

    impl Thumbnail {
        pub fn attach(ours: isize, tibia: isize) -> Result<Self, ThumbnailError> {
            // SAFETY: both handles are windows; DWM validates them.
            let id = unsafe {
                DwmRegisterThumbnail(HWND(ours as _), HWND(tibia as _))
                    .map_err(|error| ThumbnailError::Dwm(error.to_string()))?
            };
            Ok(Self(id))
        }

        /// Draws `crop` (client-area pixels of the Tibia window) filling
        /// `size` pixels of our window, less `inset` pixels on every side
        /// (the frame that shows an unlocked mirror can be dragged).
        pub fn show(&self, crop: Rect, size: (u32, u32), inset: u32) -> Result<(), ThumbnailError> {
            let inset = inset.min(size.0 / 4).min(size.1 / 4);
            let dest = Rect {
                x: inset as i32,
                y: inset as i32,
                w: size.0 - 2 * inset,
                h: size.1 - 2 * inset,
            };
            self.show_at(crop, dest)
        }

        /// Draws `crop` at `dest`, in pixels of our window. The editor and
        /// the list in the main window place several crops in one window.
        pub fn show_at(&self, crop: Rect, dest: Rect) -> Result<(), ThumbnailError> {
            let properties = DWM_THUMBNAIL_PROPERTIES {
                dwFlags: DWM_TNP_RECTSOURCE
                    | DWM_TNP_RECTDESTINATION
                    | DWM_TNP_VISIBLE
                    | DWM_TNP_OPACITY
                    | DWM_TNP_SOURCECLIENTAREAONLY,
                rcDestination: RECT {
                    left: dest.x,
                    top: dest.y,
                    right: dest.x + dest.w as i32,
                    bottom: dest.y + dest.h as i32,
                },
                rcSource: RECT {
                    left: crop.x,
                    top: crop.y,
                    right: crop.x + crop.w as i32,
                    bottom: crop.y + crop.h as i32,
                },
                opacity: 255,
                fVisible: true.into(),
                fSourceClientAreaOnly: true.into(),
            };
            debug_assert!(size_of::<DWM_THUMBNAIL_PROPERTIES>() > 0);
            // SAFETY: `self.0` came from DwmRegisterThumbnail and is still ours.
            unsafe {
                DwmUpdateThumbnailProperties(self.0, &properties)
                    .map_err(|error| ThumbnailError::Dwm(error.to_string()))
            }
        }
    }

    impl Drop for Thumbnail {
        fn drop(&mut self) {
            // SAFETY: unregisters the handle we registered, once.
            unsafe {
                let _ = DwmUnregisterThumbnail(self.0);
            }
        }
    }
}

#[cfg(not(windows))]
mod imp {
    use super::{Rect, ThumbnailError, TibiaWindow};

    pub fn is_tibia_title(title: &str) -> bool {
        title == "Tibia" || title.starts_with("Tibia - ")
    }

    pub fn find_tibia() -> Option<TibiaWindow> {
        None
    }

    pub fn tibia_titles() -> Vec<String> {
        Vec::new()
    }

    /// Off Windows there is no Tibia window to follow, so overlays stay up.
    pub fn tibia_in_front() -> bool {
        true
    }

    pub fn tibia_focused() -> bool {
        false
    }

    pub struct Thumbnail;

    impl Thumbnail {
        pub fn attach(_ours: isize, _tibia: isize) -> Result<Self, ThumbnailError> {
            Err(ThumbnailError::Unsupported)
        }

        pub fn show(&self, _crop: Rect, _size: (u32, u32), _inset: u32) -> Result<(), ThumbnailError> {
            Err(ThumbnailError::Unsupported)
        }

        pub fn show_at(&self, _crop: Rect, _dest: Rect) -> Result<(), ThumbnailError> {
            Err(ThumbnailError::Unsupported)
        }
    }
}

pub use imp::{
    find_tibia, is_tibia_title, tibia_focused, tibia_in_front, tibia_titles, Thumbnail,
};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_tibia_client_title_matches() {
        assert!(is_tibia_title("Tibia"));
        assert!(is_tibia_title("Tibia - Eldra"));
        // Our own window and look-alikes are not the client.
        assert!(!is_tibia_title("tibiarise Companion"));
        assert!(!is_tibia_title("Tibiavision"));
        assert!(!is_tibia_title("Tibia Wiki - Google Chrome"));
        assert!(!is_tibia_title(""));
    }
}

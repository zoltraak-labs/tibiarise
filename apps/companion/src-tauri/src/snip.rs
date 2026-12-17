//! Snap with a drawn area: shows the screenshot the client just saved and
//! copies the part the player drags.
//!
//! The image is a FILE the Tibia client wrote (the same one plain Snap copies),
//! never a capture of the screen.

use std::path::PathBuf;
use std::sync::Mutex;

use base64::Engine as _;
use serde::Serialize;
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder,
};
use tibiarise_companion_core::snap::{self, Region};

use crate::toast;

#[derive(Default)]
pub struct Pending(Mutex<Option<PathBuf>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SnipImage {
    pub data_url: String,
    pub width: u32,
    pub height: u32,
}

impl Pending {
    fn set(&self, path: Option<PathBuf>) {
        *self.0.lock().unwrap_or_else(|p| p.into_inner()) = path;
    }

    fn get(&self) -> Option<PathBuf> {
        self.0.lock().unwrap_or_else(|p| p.into_inner()).clone()
    }
}

/// Opens the area window over the primary monitor for a saved screenshot.
pub fn open(app: &AppHandle, path: PathBuf) {
    let Some(pending) = app.try_state::<Pending>() else {
        return;
    };
    pending.set(Some(path));
    if let Some(old) = app.get_webview_window("snip") {
        let _ = old.close();
    }
    let built = WebviewWindowBuilder::new(app, "snip", WebviewUrl::App("index.html?view=snip".into()))
        .title("Recortar screenshot")
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(false)
        .visible(false)
        .background_color(tauri::window::Color(8, 9, 10, 255))
        .build();
    let Ok(window) = built else {
        toast::show(app, false, "Não consegui abrir o recorte.");
        return;
    };
    if let Ok(Some(monitor)) = window.primary_monitor() {
        let _ = window.set_position(PhysicalPosition::new(monitor.position().x, monitor.position().y));
        let _ = window.set_size(PhysicalSize::new(monitor.size().width, monitor.size().height));
    }
    let _ = window.show();
    let _ = window.set_focus();
}

pub fn close(app: &AppHandle) {
    if let Some(pending) = app.try_state::<Pending>() {
        pending.set(None);
    }
    if let Some(window) = app.get_webview_window("snip") {
        let _ = window.close();
    }
}

/// The pending screenshot for the area window to draw on.
pub fn image(app: &AppHandle) -> Option<SnipImage> {
    let path = app.try_state::<Pending>()?.get()?;
    let bytes = std::fs::read(&path).ok()?;
    let (width, height) = image_size(&path)?;
    Some(SnipImage {
        data_url: format!(
            "data:image/png;base64,{}",
            base64::engine::general_purpose::STANDARD.encode(bytes)
        ),
        width,
        height,
    })
}

fn image_size(path: &std::path::Path) -> Option<(u32, u32)> {
    let (width, height, _) = snap::load_rgba(path).ok()?;
    Some((width as u32, height as u32))
}

/// Copies the dragged area and closes the window.
pub fn crop(app: &AppHandle, region: Region) {
    let path = app.try_state::<Pending>().and_then(|pending| pending.get());
    close(app);
    let Some(path) = path else {
        return;
    };
    match snap::copy_region(&path, region) {
        Ok(()) => toast::show(app, true, "Recorte copiado."),
        Err(error) => toast::show(app, false, &error.to_string()),
    }
}

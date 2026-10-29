//! The main window and the hunt popup.

use tauri::{AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};

const POPUP_WIDTH: f64 = 380.0;
const POPUP_HEIGHT: f64 = 500.0;

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// Opens the "save this hunt?" popup near the tray, or brings it back.
pub fn show_hunt_popup(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("hunt") {
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }
    let built = WebviewWindowBuilder::new(app, "hunt", WebviewUrl::App("index.html?view=hunt".into()))
        .title("TibiaRise Companion")
        .inner_size(POPUP_WIDTH, POPUP_HEIGHT)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .background_color(tauri::window::Color(13, 14, 16, 255))
        .visible(false)
        .build();
    let window = match built {
        Ok(window) => window,
        Err(error) => {
            log::error!("could not open the hunt popup: {error}");
            return;
        }
    };
    if let Ok(Some(monitor)) = window.primary_monitor() {
        let scale = monitor.scale_factor();
        let size = monitor.size();
        let origin = monitor.position();
        // Bottom right, above where the Windows taskbar usually sits.
        let x = origin.x + size.width as i32 - ((POPUP_WIDTH + 24.0) * scale) as i32;
        let y = origin.y + size.height as i32 - ((POPUP_HEIGHT + 72.0) * scale) as i32;
        let _ = window.set_position(PhysicalPosition::new(x, y));
    }
    let _ = window.show();
    let _ = window.set_focus();
}

pub fn close_hunt_popup(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("hunt") {
        let _ = window.close();
    }
}

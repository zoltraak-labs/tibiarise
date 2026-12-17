//! A short message over the game: "Screenshot copiado."
//!
//! A small window that ignores the mouse and never takes focus, so it cannot
//! get in the way of the game, and closes by itself.

use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};

const WIDTH: f64 = 340.0;
const HEIGHT: f64 = 52.0;
const SHOWN_FOR: Duration = Duration::from_millis(2600);

/// Percent-encodes a message for a URL query.
pub(crate) fn encode(text: &str) -> String {
    let mut out = String::new();
    for byte in text.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char);
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

pub fn show(app: &AppHandle, ok: bool, message: &str) {
    if let Some(old) = app.get_webview_window("toast") {
        let _ = old.close();
    }
    let url = format!(
        "index.html?view=toast&ok={}&msg={}",
        u8::from(ok),
        encode(message)
    );
    let built = WebviewWindowBuilder::new(app, "toast", WebviewUrl::App(url.into()))
        .title("TibiaRise Companion")
        .inner_size(WIDTH, HEIGHT)
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(false)
        .focused(false)
        .visible(false)
        .background_color(tauri::window::Color(22, 23, 26, 255))
        .build();
    let Ok(window) = built else { return };
    let _ = window.set_ignore_cursor_events(true);
    if let Ok(Some(monitor)) = window.primary_monitor() {
        let scale = monitor.scale_factor();
        let size = monitor.size();
        let origin = monitor.position();
        let x = origin.x + ((f64::from(size.width) - WIDTH * scale) / 2.0) as i32;
        let y = origin.y + size.height as i32 - ((HEIGHT + 120.0) * scale) as i32;
        let _ = window.set_position(PhysicalPosition::new(x, y));
    }
    let _ = window.show();
    let app = app.clone();
    thread::spawn(move || {
        thread::sleep(SHOWN_FOR);
        if let Some(window) = app.get_webview_window("toast") {
            let _ = window.close();
        }
    });
}

#[cfg(test)]
mod tests {
    use super::encode;

    #[test]
    fn a_message_is_encoded_for_a_url() {
        assert_eq!(encode("Screenshot copiado."), "Screenshot%20copiado.");
        assert_eq!(encode("é & ?"), "%C3%A9%20%26%20%3F");
    }
}

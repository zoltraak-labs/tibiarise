//! Notices when the player copies the Hunt Analyser or the Party Hunt
//! Analyser.
//!
//! Only text that looks like a session is kept; anything else is dropped at
//! once, never stored or sent.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;

use clipboard_master::{CallbackResult, ClipboardHandler, Master};
use serde::Serialize;

/// Which analyser a copied session came from. A party session goes to a
/// party; a solo one goes to a character's profit.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SessionKind {
    Party,
    Solo,
}

/// The kind of a copied analyser text, or None for anything else. Both start
/// with "Session data"; only the Party Hunt Analyser names a leader.
pub fn classify(text: &str) -> Option<SessionKind> {
    let mut lines = text.lines().map(str::trim).filter(|line| !line.is_empty());
    if !lines.next()?.starts_with("Session data") {
        return None;
    }
    if lines.any(|line| line.ends_with("(Leader)")) {
        Some(SessionKind::Party)
    } else {
        Some(SessionKind::Solo)
    }
}

struct Handler<F: Fn(String, SessionKind) + Send + 'static> {
    enabled: Arc<AtomicBool>,
    on_session: F,
}

/// One clipboard change. While capture is off the clipboard is not read at
/// all (CLIP-05); text that is not a session is dropped here.
fn on_change(
    enabled: &AtomicBool,
    read: impl FnOnce() -> Option<String>,
    on_session: impl Fn(String, SessionKind),
) {
    if !enabled.load(Ordering::Relaxed) {
        return;
    }
    if let Some(text) = read() {
        if let Some(kind) = classify(&text) {
            on_session(text, kind);
        }
    }
}

impl<F: Fn(String, SessionKind) + Send + 'static> ClipboardHandler for Handler<F> {
    fn on_clipboard_change(&mut self) -> CallbackResult {
        on_change(
            &self.enabled,
            || arboard::Clipboard::new().and_then(|mut board| board.get_text()).ok(),
            &self.on_session,
        );
        CallbackResult::Next
    }
}

/// Listens for clipboard changes on a background thread. While `enabled` is
/// false the clipboard is not read at all.
pub fn listen<F>(enabled: Arc<AtomicBool>, on_session: F)
where
    F: Fn(String, SessionKind) + Send + 'static,
{
    thread::spawn(move || {
        let handler = Handler {
            enabled,
            on_session,
        };
        match Master::new(handler) {
            Ok(mut master) => {
                if let Err(error) = master.run() {
                    log::error!("clipboard listener stopped: {error}");
                }
            }
            Err(error) => log::error!("clipboard listener failed to start: {error}"),
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    const PARTY: &str = "Session data: From 2026-10-28, 19:58:02 to 2026-10-28, 21:40:11
Session: 01:42h
Loot Type: Market
Loot: 4,218,300
Supplies: 1,902,110
Balance: 2,316,190
Gui (Leader)
	Loot: 4,218,300";

    const SOLO: &str = "Session data: From 2026-10-28, 19:58:02 to 2026-10-28, 21:40:11
Session: 01:42h
Raw XP Gain: 1,000,000
XP Gain: 1,500,000
Loot: 500,000
Supplies: 200,000
Balance: 300,000";

    #[test]
    fn a_party_session_is_recognised() {
        assert_eq!(classify(PARTY), Some(SessionKind::Party));
    }

    #[test]
    fn a_solo_session_is_recognised() {
        assert_eq!(classify(SOLO), Some(SessionKind::Solo));
    }

    #[test]
    fn leading_blank_lines_do_not_matter() {
        assert_eq!(classify(&format!("\n\n  \n{PARTY}")), Some(SessionKind::Party));
        assert_eq!(classify(&format!("\n \n{SOLO}")), Some(SessionKind::Solo));
    }

    #[test]
    fn other_text_is_ignored() {
        assert_eq!(classify("my password is hunter2"), None);
        assert_eq!(classify(""), None);
        assert_eq!(classify("  \n\n"), None);
        assert_eq!(classify("Gui (Leader)\nSession data:"), None);
    }

    #[test]
    fn turning_capture_off_stops_reading_the_clipboard() {
        use std::cell::{Cell, RefCell};

        let enabled = AtomicBool::new(true);
        let reads = Cell::new(0);
        let sessions = RefCell::new(Vec::new());
        let read = || {
            reads.set(reads.get() + 1);
            Some(PARTY.to_string())
        };
        let save = |text: String, kind: SessionKind| sessions.borrow_mut().push((text, kind));

        on_change(&enabled, read, save);
        assert_eq!(reads.get(), 1);
        assert_eq!(sessions.borrow().as_slice(), [(PARTY.to_string(), SessionKind::Party)]);

        enabled.store(false, Ordering::Relaxed);
        on_change(&enabled, read, save);
        assert_eq!(reads.get(), 1, "the clipboard was read while capture was off");
        assert_eq!(sessions.borrow().len(), 1);

        enabled.store(true, Ordering::Relaxed);
        on_change(&enabled, || Some("my password is hunter2".into()), save);
        assert_eq!(sessions.borrow().len(), 1);
    }
}

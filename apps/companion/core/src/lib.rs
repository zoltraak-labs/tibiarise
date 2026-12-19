//! What the TibiaRise Companion does, without the desktop shell.
//!
//! It never touches the Tibia process: it reads the screenshots the client
//! saves and text the player copies, and talks to TibiaRise.

pub mod api;
pub mod backfill;
pub mod clipboard;
pub mod credentials;
pub mod filename;
pub mod live;
pub mod mirror;
pub mod ocr;
pub mod pairing;
pub mod queue;
pub mod settings;
pub mod snap;
pub mod sound;
pub mod timers;
pub mod tray;
pub mod watcher;

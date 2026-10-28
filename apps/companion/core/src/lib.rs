//! What the TibiaRise Companion does, without the desktop shell.
//!
//! It never touches the Tibia process: it reads the screenshots the client
//! saves and text the player copies, and talks to TibiaRise.

pub mod filename;
pub mod watcher;
pub mod ocr;
pub mod queue;
pub mod api;
pub mod credentials;
pub mod pairing;

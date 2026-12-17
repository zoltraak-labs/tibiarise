//! Mirrors: floating copies of small parts of the Tibia window.
//!
//! A mirror only SHOWS pixels. The Windows compositor (DWM) draws the chosen
//! crop of the Tibia window straight into our own window (`thumbnail`), so no
//! frame ever enters this process: there is nothing to read, analyse, save or
//! send. Decision AD-007 in `.specs/STATE.md`; spec in
//! `.specs/features/companion-vision/spec.md`.
//!
//! The `guards` test below fails the build if anything here starts to import
//! the OCR, queue, API, clipboard or image code, or calls a pixel-reading
//! API.

pub mod model;
pub mod store;
pub mod thumbnail;

#[cfg(test)]
mod guards {
    const FILES: [(&str, &str); 4] = [
        ("mod.rs", include_str!("mod.rs")),
        ("model.rs", include_str!("model.rs")),
        ("store.rs", include_str!("store.rs")),
        ("thumbnail.rs", include_str!("thumbnail.rs")),
    ];

    /// Code a mirror must never use: the rest of the app that reads images
    /// or talks to the network, and the Win32/D3D calls that copy pixels out
    /// of a window.
    const FORBIDDEN: [&str; 16] = [
        "crate::ocr",
        "crate::queue",
        "crate::api",
        "crate::clipboard",
        "crate::watcher",
        "crate::backfill",
        "arboard",
        "reqwest",
        "use image",
        "image::",
        "BitBlt",
        "GetDIBits",
        "GetPixel",
        "PrintWindow",
        "GraphicsCapture",
        "SendInput",
    ];

    /// The part of a file before its test module, so the lists above do not
    /// match themselves.
    fn code(source: &str) -> &str {
        let cut = source
            .find("#[cfg(test)]")
            .unwrap_or(source.len());
        &source[..cut]
    }

    #[test]
    fn mirror_code_never_reads_pixels_or_reaches_other_modules() {
        for (name, source) in FILES {
            let code = code(source);
            for word in FORBIDDEN {
                // Doc comments may name a forbidden call to explain the rule.
                let used = code
                    .lines()
                    .filter(|line| !line.trim_start().starts_with("//"))
                    .any(|line| line.contains(word));
                assert!(!used, "{name} uses `{word}`, which a mirror must never do");
            }
        }
    }

    #[test]
    fn only_the_store_touches_the_disk_and_only_for_its_own_json() {
        for (name, source) in FILES {
            let code = code(source);
            let touches_disk = code
                .lines()
                .filter(|line| !line.trim_start().starts_with("//"))
                .any(|line| line.contains("std::fs") || line.contains("fs::"));
            assert_eq!(touches_disk, name == "store.rs", "{name}");
        }
    }
}

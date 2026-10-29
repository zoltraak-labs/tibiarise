//! Runs the real OCR engines on screenshot fixtures. Each `*.png` with a
//! `*.expected` file next to it must yield that name.
//!
//! Needs the ocrs models: run `scripts/download-models.sh`, then
//! `OCRS_MODELS_DIR=src-tauri/resources/models cargo test --release`.
//! Skipped when the variable is not set.

use std::fs;
use std::path::PathBuf;

use tibiarise_companion_core::filename;
use tibiarise_companion_core::ocr::{self, OcrEngine, OcrsEngine};

fn fixtures() -> Vec<(PathBuf, String)> {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures");
    let mut found = Vec::new();
    for dir in fs::read_dir(root).unwrap().flatten() {
        for entry in fs::read_dir(dir.path()).unwrap().flatten() {
            let path = entry.path();
            if path.extension().is_some_and(|ext| ext == "png") {
                if let Ok(expected) = fs::read_to_string(path.with_extension("expected")) {
                    found.push((path, expected.trim().to_string()));
                }
            }
        }
    }
    found.sort();
    found
}

#[test]
fn ocrs_reads_the_names_in_every_fixture() {
    let Ok(models) = std::env::var("OCRS_MODELS_DIR") else {
        eprintln!("OCRS_MODELS_DIR not set; skipping");
        return;
    };
    let engines: Vec<Box<dyn OcrEngine>> = vec![Box::new(
        OcrsEngine::load(&PathBuf::from(models)).expect("models"),
    )];
    let cases = fixtures();
    assert!(!cases.is_empty());
    let mut misses = Vec::new();
    for (path, expected) in &cases {
        let name = path.file_name().unwrap().to_str().unwrap();
        let kind = filename::parse(name)
            .expect("fixture names are screenshot names")
            .event_type;
        let got = ocr::read_name(path, kind, &engines);
        if got.as_deref() != Some(expected.as_str()) {
            misses.push(format!("{name}: expected {expected:?}, got {got:?}"));
        }
    }
    assert!(
        misses.is_empty(),
        "{} of {} missed:\n{}",
        misses.len(),
        cases.len(),
        misses.join("\n")
    );
}

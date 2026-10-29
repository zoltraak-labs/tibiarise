//! Reads achievement and creature names from screenshots, on this PC only.
//!
//! Engines sit behind [`OcrEngine`] so each OS can bring its own. `ocrs`
//! (pure Rust) runs everywhere; Windows' built-in OCR is the fallback there.

use std::path::Path;
use std::sync::LazyLock;

use anyhow::{Context, Result};
use image::RgbImage;
use regex::Regex;

use crate::filename::EventType;

pub trait OcrEngine: Send + Sync {
    fn name(&self) -> &'static str;
    /// The image's text, one entry per line.
    fn read_lines(&self, path: &Path, image: &RgbImage) -> Result<Vec<String>>;
}

// The client prints the name between double quotes. OCR may make them curly
// or misread what follows the closing one, so a quoted name ends at the next
// double quote. Without quotes, the name runs to the end of the line.
const ACHIEVEMENT_PHRASE: &str = r"earned\s+the\s+achievement";
const CREATURE_PHRASE: &str = r"details\s+for\s+the\s+creature";

fn quoted(phrase: &str) -> Regex {
    Regex::new(&format!(r#"(?i){phrase}\s*["“”]\s*([^"“”]+?)\s*["“”]"#)).unwrap()
}

fn unquoted(phrase: &str) -> Regex {
    Regex::new(&format!(r#"(?i){phrase}\s+['‘’]?(.+?)['‘’]?\s*\.?\s*$"#)).unwrap()
}

static ACHIEVEMENT: LazyLock<[Regex; 2]> =
    LazyLock::new(|| [quoted(ACHIEVEMENT_PHRASE), unquoted(ACHIEVEMENT_PHRASE)]);
static CREATURE: LazyLock<[Regex; 2]> =
    LazyLock::new(|| [quoted(CREATURE_PHRASE), unquoted(CREATURE_PHRASE)]);

/// The name in one OCR'd line, if the line is the message for this event.
pub fn name_in_line(line: &str, kind: EventType) -> Option<String> {
    let patterns = match kind {
        EventType::Achievement => &*ACHIEVEMENT,
        EventType::BestiaryUnlocked | EventType::BestiaryCompleted => &*CREATURE,
        _ => return None,
    };
    let line = line.trim();
    let raw = patterns
        .iter()
        .find_map(|pattern| pattern.captures(line))?
        .get(1)?
        .as_str();
    let name = raw.trim_matches(|c: char| "\"“”.".contains(c) || c.is_whitespace());
    (!name.is_empty() && name.len() <= 120).then(|| name.to_string())
}

/// The first line that carries the event's name.
pub fn name_in_lines(lines: &[String], kind: EventType) -> Option<String> {
    lines.iter().find_map(|line| name_in_line(line, kind))
}

/// Reads the event's name from the screenshot, trying each engine in order
/// until one finds it. None when no engine does: the event is still sent,
/// just without a name.
pub fn read_name(path: &Path, kind: EventType, engines: &[Box<dyn OcrEngine>]) -> Option<String> {
    if !kind.wants_name() || engines.is_empty() {
        return None;
    }
    let image = match image::open(path) {
        Ok(image) => image.into_rgb8(),
        Err(error) => {
            log::warn!("cannot decode {}: {error}", path.display());
            return None;
        }
    };
    for engine in engines {
        match engine.read_lines(path, &image) {
            Ok(lines) => {
                if let Some(name) = name_in_lines(&lines, kind) {
                    return Some(name);
                }
            }
            Err(error) => log::warn!("{} failed: {error:#}", engine.name()),
        }
    }
    None
}

/// `ocrs` with its two models loaded from disk.
pub struct OcrsEngine {
    engine: ocrs::OcrEngine,
}

impl OcrsEngine {
    pub fn load(models_dir: &Path) -> Result<Self> {
        let detection = rten::Model::load_file(models_dir.join("text-detection.onnx"))
            .context("loading the text detection model")?;
        let recognition = rten::Model::load_file(models_dir.join("text-recognition.onnx"))
            .context("loading the text recognition model")?;
        let engine = ocrs::OcrEngine::new(ocrs::OcrEngineParams {
            detection_model: Some(detection),
            recognition_model: Some(recognition),
            ..Default::default()
        })?;
        Ok(Self { engine })
    }
}

impl OcrEngine for OcrsEngine {
    fn name(&self) -> &'static str {
        "ocrs"
    }

    fn read_lines(&self, _path: &Path, image: &RgbImage) -> Result<Vec<String>> {
        let source = ocrs::ImageSource::from_bytes(image.as_raw(), image.dimensions())?;
        let input = self.engine.prepare_input(source)?;
        let words = self.engine.detect_words(&input)?;
        let lines = self.engine.find_text_lines(&input, &words);
        let texts = self.engine.recognize_text(&input, &lines)?;
        Ok(texts
            .into_iter()
            .flatten()
            .map(|line| line.to_string())
            .collect())
    }
}

#[cfg(windows)]
pub use windows_engine::WindowsOcrEngine;

#[cfg(windows)]
mod windows_engine {
    use super::*;
    use windows::core::HSTRING;
    use windows::Globalization::Language;
    use windows::Graphics::Imaging::BitmapDecoder;
    use windows::Media::Ocr::OcrEngine as WinOcr;
    use windows::Storage::{FileAccessMode, StorageFile};

    /// Windows' built-in OCR. Needs the English OCR language pack, which
    /// Windows installs with an English display language.
    pub struct WindowsOcrEngine;

    impl WindowsOcrEngine {
        /// None when no English OCR pack is installed.
        pub fn available() -> Option<Self> {
            let language = Language::CreateLanguage(&HSTRING::from("en-US")).ok()?;
            WinOcr::TryCreateFromLanguage(&language).ok().map(|_| Self)
        }
    }

    impl OcrEngine for WindowsOcrEngine {
        fn name(&self) -> &'static str {
            "windows"
        }

        fn read_lines(&self, path: &Path, _image: &RgbImage) -> Result<Vec<String>> {
            let absolute = std::fs::canonicalize(path)?;
            let shown = absolute
                .to_string_lossy()
                .trim_start_matches(r"\\?\")
                .to_string();
            let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(shown))?.join()?;
            let stream = file.OpenAsync(FileAccessMode::Read)?.join()?;
            let decoder = BitmapDecoder::CreateAsync(&stream)?.join()?;
            let bitmap = decoder.GetSoftwareBitmapAsync()?.join()?;
            let language = Language::CreateLanguage(&HSTRING::from("en-US"))?;
            let engine = WinOcr::TryCreateFromLanguage(&language)?;
            let result = engine.RecognizeAsync(&bitmap)?.join()?;
            let mut lines = Vec::new();
            for line in result.Lines()? {
                lines.push(line.Text()?.to_string());
            }
            Ok(lines)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    #[test]
    fn reads_the_achievement_from_the_server_log_message() {
        let line = r#"21:12 Congratulations! You earned the achievement "Alumni"."#;
        assert_eq!(
            name_in_line(line, EventType::Achievement).as_deref(),
            Some("Alumni")
        );
    }

    #[test]
    fn tolerates_curly_or_missing_quotes_from_ocr() {
        for line in [
            "You earned the achievement “Bane of the Hive”.",
            "You earned the achievement Bane of the Hive.",
            "you EARNED the achievement 'Bane of the Hive'",
        ] {
            assert_eq!(
                name_in_line(line, EventType::Achievement).as_deref(),
                Some("Bane of the Hive"),
                "{line}"
            );
        }
    }

    #[test]
    fn a_quoted_name_ends_at_its_closing_quote_whatever_ocr_read_after_it() {
        let line = r#"21:12 Congratulations! You earned the achievement "Alumni"l"#;
        assert_eq!(
            name_in_line(line, EventType::Achievement).as_deref(),
            Some("Alumni")
        );
    }

    #[test]
    fn apostrophes_inside_quoted_names_are_kept() {
        let line = r#"You earned the achievement "Bibby's Bloodbath"."#;
        assert_eq!(
            name_in_line(line, EventType::Achievement).as_deref(),
            Some("Bibby's Bloodbath")
        );
    }

    #[test]
    fn reads_the_creature_from_the_bestiary_message() {
        let line = r#"You unlocked details for the creature "Abyssal Calamary"."#;
        assert_eq!(
            name_in_line(line, EventType::BestiaryUnlocked).as_deref(),
            Some("Abyssal Calamary")
        );
        assert_eq!(
            name_in_line(line, EventType::BestiaryCompleted).as_deref(),
            Some("Abyssal Calamary")
        );
    }

    #[test]
    fn other_lines_and_types_give_no_name() {
        assert_eq!(
            name_in_line("You advanced to level 1368.", EventType::Achievement),
            None
        );
        assert_eq!(
            name_in_line(
                r#"You earned the achievement "Alumni"."#,
                EventType::LevelUp
            ),
            None
        );
        assert_eq!(
            name_in_line(r#"You earned the achievement ""."#, EventType::Achievement),
            None
        );
    }

    #[test]
    fn the_first_matching_line_wins() {
        let lines = vec![
            "Loot of a demon: nothing".to_string(),
            r#"You earned the achievement "Alumni"."#.to_string(),
            r#"You earned the achievement "Other"."#.to_string(),
        ];
        assert_eq!(
            name_in_lines(&lines, EventType::Achievement).as_deref(),
            Some("Alumni")
        );
    }

    struct Fake {
        lines: Vec<String>,
        calls: Arc<AtomicUsize>,
    }

    impl OcrEngine for Fake {
        fn name(&self) -> &'static str {
            "fake"
        }
        fn read_lines(&self, _: &Path, _: &RgbImage) -> Result<Vec<String>> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            Ok(self.lines.clone())
        }
    }

    fn png(dir: &Path) -> std::path::PathBuf {
        let path = dir.join("shot.png");
        RgbImage::new(8, 8).save(&path).unwrap();
        path
    }

    #[test]
    fn the_fallback_runs_only_when_the_primary_finds_nothing() {
        let dir = tempfile::tempdir().unwrap();
        let path = png(dir.path());
        let primary_calls = Arc::new(AtomicUsize::new(0));
        let fallback_calls = Arc::new(AtomicUsize::new(0));
        let engines: Vec<Box<dyn OcrEngine>> = vec![
            Box::new(Fake {
                lines: vec!["noise".into()],
                calls: primary_calls.clone(),
            }),
            Box::new(Fake {
                lines: vec![r#"You earned the achievement "Alumni"."#.into()],
                calls: fallback_calls.clone(),
            }),
        ];
        assert_eq!(
            read_name(&path, EventType::Achievement, &engines).as_deref(),
            Some("Alumni")
        );
        assert_eq!(primary_calls.load(Ordering::SeqCst), 1);
        assert_eq!(fallback_calls.load(Ordering::SeqCst), 1);

        let found_first: Vec<Box<dyn OcrEngine>> = vec![
            Box::new(Fake {
                lines: vec![r#"You earned the achievement "Alumni"."#.into()],
                calls: primary_calls.clone(),
            }),
            Box::new(Fake {
                lines: vec![],
                calls: fallback_calls.clone(),
            }),
        ];
        read_name(&path, EventType::Achievement, &found_first);
        assert_eq!(fallback_calls.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn events_without_a_name_and_unreadable_images_skip_ocr() {
        let dir = tempfile::tempdir().unwrap();
        let calls = Arc::new(AtomicUsize::new(0));
        let engines: Vec<Box<dyn OcrEngine>> = vec![Box::new(Fake {
            lines: vec![],
            calls: calls.clone(),
        })];
        assert_eq!(
            read_name(&png(dir.path()), EventType::LevelUp, &engines),
            None
        );
        let broken = dir.path().join("broken.png");
        std::fs::write(&broken, b"not a png").unwrap();
        assert_eq!(read_name(&broken, EventType::Achievement, &engines), None);
        assert_eq!(calls.load(Ordering::SeqCst), 0);
    }
}

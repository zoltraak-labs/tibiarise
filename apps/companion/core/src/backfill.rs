//! The one-time import of screenshots that existed before pairing.

use std::collections::BTreeMap;
use std::path::PathBuf;

use serde::Serialize;

use crate::filename::{self, EventType, ScreenshotEvent};
use crate::queue::QueuedEvent;
use crate::settings::Settings;

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CharacterCount {
    pub name: String,
    pub verified: bool,
    pub total: usize,
    pub achievements: usize,
    pub bestiary: usize,
    pub bosses: usize,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct BackfillPlan {
    /// Events of verified characters, ready to queue.
    pub events: Vec<(PathBuf, ScreenshotEvent)>,
    pub counts: Vec<CharacterCount>,
}

/// Reads the existing screenshots and counts them per character. Only
/// verified characters' events are kept for import; the rest are listed so
/// the player sees why they are skipped.
pub fn plan(paths: &[PathBuf], verified: &[String]) -> BackfillPlan {
    let verified: Vec<String> = verified.iter().map(|name| name.to_lowercase()).collect();
    let mut counts: BTreeMap<String, CharacterCount> = BTreeMap::new();
    let mut events = Vec::new();

    for path in paths {
        let Some(name) = path.file_name().and_then(|name| name.to_str()) else {
            continue;
        };
        let Some(event) = filename::parse(name) else {
            continue;
        };
        let is_verified = verified.contains(&event.character.to_lowercase());
        let count = counts
            .entry(event.character.to_lowercase())
            .or_insert_with(|| CharacterCount {
                name: event.character.clone(),
                verified: is_verified,
                ..Default::default()
            });
        count.total += 1;
        match event.event_type {
            EventType::Achievement => count.achievements += 1,
            EventType::BestiaryUnlocked | EventType::BestiaryCompleted => count.bestiary += 1,
            EventType::BossDefeated => count.bosses += 1,
            _ => {}
        }
        if is_verified {
            events.push((path.clone(), event));
        }
    }

    let mut counts: Vec<CharacterCount> = counts.into_values().collect();
    counts.sort_by(|a, b| b.verified.cmp(&a.verified).then(b.total.cmp(&a.total)));
    BackfillPlan { events, counts }
}

/// The import is offered once (SHOT-11). Gives the plan to show, or None
/// when it was already answered. A folder with nothing to import counts as
/// answered, so the offer never shows up later for old files.
///
/// `verified` is None while the account could not be loaded (offline). Then
/// nothing is offered and nothing is used up: every character would look
/// unverified, and skipping that offer would lose the import for good.
pub fn offer(
    settings: &mut Settings,
    paths: &[PathBuf],
    verified: Option<&[String]>,
) -> Option<BackfillPlan> {
    let verified = verified?;
    if settings.backfill_offered {
        return None;
    }
    let plan = plan(paths, verified);
    if plan.counts.is_empty() {
        settings.backfill_offered = true;
        return None;
    }
    Some(plan)
}

/// Records the player's answer, import or skip. Save the settings after it.
pub fn answer(settings: &mut Settings) {
    settings.backfill_offered = true;
}

/// An imported event: flagged as backfill so it never alerts the overlay (SHOT-12).
pub fn queued(event: ScreenshotEvent, name: Option<String>) -> QueuedEvent {
    QueuedEvent {
        character_name: event.character,
        event_type: event.event_type,
        occurred_at: event.occurred_at,
        name,
        backfill: true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn paths(names: &[&str]) -> Vec<PathBuf> {
        names
            .iter()
            .map(|name| PathBuf::from(format!("/shots/{name}")))
            .collect()
    }

    #[test]
    fn counts_per_character_and_keeps_only_verified_events() {
        let plan = plan(
            &paths(&[
                "2026-10-01_101010_Gui_Achievement.png",
                "2026-10-02_101010_Gui_BestiaryEntryCompleted.png",
                "2026-10-03_101010_gui_BossDefeated.png",
                "2026-10-04_101010_Gui_LevelUp.png",
                "2026-10-05_101010_Old Mage_Achievement.png",
                "2026-10-06_101010_Gui_Hotkey.png",
                "notes.png",
            ]),
            &["Gui".to_string()],
        );
        assert_eq!(plan.events.len(), 4);
        assert_eq!(
            plan.counts,
            vec![
                CharacterCount {
                    name: "Gui".into(),
                    verified: true,
                    total: 4,
                    achievements: 1,
                    bestiary: 1,
                    bosses: 1,
                },
                CharacterCount {
                    name: "Old Mage".into(),
                    verified: false,
                    total: 1,
                    achievements: 1,
                    bestiary: 0,
                    bosses: 0,
                },
            ]
        );
    }

    #[test]
    fn an_empty_folder_plans_nothing() {
        assert_eq!(plan(&[], &["Gui".into()]), BackfillPlan::default());
    }

    #[test]
    fn the_offer_is_shown_once_and_the_answer_survives_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("settings.json");
        let shots = paths(&["2026-10-01_101010_Gui_Achievement.png"]);
        let verified = ["Gui".to_string()];

        let mut settings = Settings::load(&file);
        let first = offer(&mut settings, &shots, Some(&verified)).expect("offered on first run");
        assert_eq!(first.counts[0].total, 1);
        // Shown again until answered, e.g. the window was reopened.
        assert!(offer(&mut settings, &shots, Some(&verified)).is_some());

        answer(&mut settings);
        settings.save(&file).unwrap();

        let mut restarted = Settings::load(&file);
        assert!(restarted.backfill_offered);
        assert_eq!(offer(&mut restarted, &shots, Some(&verified)), None);
    }

    #[test]
    fn nothing_to_import_is_never_offered_later() {
        let mut settings = Settings::default();
        let gui = ["Gui".to_string()];
        assert_eq!(offer(&mut settings, &paths(&["notes.png"]), Some(&gui)), None);
        assert!(settings.backfill_offered);
        let later = paths(&["2026-10-01_101010_Gui_Achievement.png"]);
        assert_eq!(offer(&mut settings, &later, Some(&gui)), None);
    }

    #[test]
    fn nothing_is_offered_or_used_up_while_the_account_is_unknown() {
        let mut settings = Settings::default();
        let shots = paths(&["2026-10-01_101010_Gui_Achievement.png"]);
        assert_eq!(offer(&mut settings, &shots, None), None);
        assert!(!settings.backfill_offered);
        let gui = ["Gui".to_string()];
        let plan = offer(&mut settings, &shots, Some(&gui)).expect("offered once the account loads");
        assert!(plan.counts[0].verified);
    }

    #[test]
    fn every_imported_event_is_flagged_as_backfill() {
        let plan = plan(
            &paths(&[
                "2026-10-01_101010_Gui_Achievement.png",
                "2026-10-02_101010_Gui_LevelUp.png",
            ]),
            &["Gui".to_string()],
        );
        let queued: Vec<QueuedEvent> = plan
            .events
            .into_iter()
            .map(|(_, event)| queued(event, Some("Alumni".into())))
            .collect();
        assert_eq!(queued.len(), 2);
        assert!(queued.iter().all(|event| event.backfill));
        assert_eq!(queued[0].character_name, "Gui");
        assert_eq!(queued[0].event_type, EventType::Achievement);
        assert_eq!(queued[1].event_type, EventType::LevelUp);
        assert_eq!(queued[0].name.as_deref(), Some("Alumni"));
        let json = serde_json::to_value(&queued[1]).unwrap();
        assert_eq!(json["backfill"], serde_json::Value::Bool(true));
    }
}

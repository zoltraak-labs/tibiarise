//! Reads the Tibia client's auto screenshot names:
//! `YYYY-MM-DD_HHMMSSmmm_CharacterName_Trigger.png`.

use std::sync::LazyLock;

use chrono::{DateTime, FixedOffset, Local, NaiveDate, NaiveDateTime, NaiveTime, TimeZone, Utc};
use regex::Regex;
use serde::{Deserialize, Serialize};

static NAME: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^(\d{4})-(\d{2})-(\d{2})_(\d{6,9})_(.+)_([A-Za-z]+)\.png$").unwrap()
});

/// The in-game events the companion sends. The names match the server's
/// `CharacterEventType`.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum EventType {
    Achievement,
    BestiaryUnlocked,
    BestiaryCompleted,
    BossDefeated,
    LevelUp,
    SkillUp,
    DeathPve,
    DeathPvp,
    TreasureFound,
}

impl EventType {
    /// The trigger part of a screenshot name. Triggers the companion does not
    /// track (Hotkey, LowHealth, ValuableLoot…) give None.
    pub fn from_trigger(trigger: &str) -> Option<Self> {
        Some(match trigger.to_ascii_lowercase().as_str() {
            "achievement" => Self::Achievement,
            "bestiaryentryunlocked" => Self::BestiaryUnlocked,
            "bestiaryentrycompleted" => Self::BestiaryCompleted,
            "bossdefeated" => Self::BossDefeated,
            "levelup" => Self::LevelUp,
            "skillup" => Self::SkillUp,
            "deathpve" => Self::DeathPve,
            "deathpvp" => Self::DeathPvp,
            "treasurefound" => Self::TreasureFound,
            _ => return None,
        })
    }

    /// The name the server expects, e.g. `LEVEL_UP`.
    pub fn api_name(self) -> &'static str {
        match self {
            Self::Achievement => "ACHIEVEMENT",
            Self::BestiaryUnlocked => "BESTIARY_UNLOCKED",
            Self::BestiaryCompleted => "BESTIARY_COMPLETED",
            Self::BossDefeated => "BOSS_DEFEATED",
            Self::LevelUp => "LEVEL_UP",
            Self::SkillUp => "SKILL_UP",
            Self::DeathPve => "DEATH_PVE",
            Self::DeathPvp => "DEATH_PVP",
            Self::TreasureFound => "TREASURE_FOUND",
        }
    }

    /// Whether the companion tries to read a name (achievement or creature)
    /// from the image.
    pub fn wants_name(self) -> bool {
        matches!(
            self,
            Self::Achievement | Self::BestiaryUnlocked | Self::BestiaryCompleted
        )
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ScreenshotEvent {
    pub character: String,
    pub event_type: EventType,
    pub occurred_at: DateTime<Utc>,
}

/// Parses a screenshot name, reading its time in the PC's own time zone,
/// which is the clock the client writes into the name.
pub fn parse(file_name: &str) -> Option<ScreenshotEvent> {
    parse_in(file_name, &Local)
}

/// Same as [`parse`] with an explicit time zone.
pub fn parse_in<Tz: TimeZone>(file_name: &str, zone: &Tz) -> Option<ScreenshotEvent> {
    let caps = NAME.captures(file_name)?;
    let event_type = EventType::from_trigger(&caps[6])?;
    let character = caps[5].trim().to_string();
    if character.is_empty() {
        return None;
    }

    let date = NaiveDate::from_ymd_opt(
        caps[1].parse().ok()?,
        caps[2].parse().ok()?,
        caps[3].parse().ok()?,
    )?;
    let digits = &caps[4];
    let millis: u32 = if digits.len() > 6 {
        format!("{:0<3}", &digits[6..]).parse().ok()?
    } else {
        0
    };
    let time = NaiveTime::from_hms_milli_opt(
        digits[0..2].parse().ok()?,
        digits[2..4].parse().ok()?,
        digits[4..6].parse().ok()?,
        millis,
    )?;
    let local = NaiveDateTime::new(date, time);
    // In the hour a DST change repeats, take the earlier reading.
    let occurred_at = zone
        .from_local_datetime(&local)
        .earliest()?
        .with_timezone(&Utc);

    Some(ScreenshotEvent {
        character,
        event_type,
        occurred_at,
    })
}

/// A fixed offset helper for callers and tests.
pub fn offset_hours(hours: i32) -> FixedOffset {
    FixedOffset::east_opt(hours * 3600).expect("valid offset")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn utc(s: &str) -> DateTime<Utc> {
        DateTime::parse_from_rfc3339(s).unwrap().with_timezone(&Utc)
    }

    #[test]
    fn reads_a_level_up_with_milliseconds_in_local_time() {
        let event = parse_in("2026-10-28_214310123_Gui_LevelUp.png", &offset_hours(-3)).unwrap();
        assert_eq!(event.character, "Gui");
        assert_eq!(event.event_type, EventType::LevelUp);
        assert_eq!(event.occurred_at, utc("2026-10-29T00:43:10.123Z"));
    }

    #[test]
    fn keeps_spaces_and_underscores_inside_the_character_name() {
        let event = parse_in(
            "2021-03-24_181034186_Lord Bidu Kina_BossDefeated.png",
            &offset_hours(0),
        )
        .unwrap();
        assert_eq!(event.character, "Lord Bidu Kina");
        assert_eq!(event.event_type, EventType::BossDefeated);
    }

    #[test]
    fn accepts_six_digit_times() {
        let event = parse_in("2026-10-28_214310_Gui_Achievement.png", &offset_hours(0)).unwrap();
        assert_eq!(event.occurred_at, utc("2026-10-28T21:43:10Z"));
    }

    #[test]
    fn maps_every_tracked_trigger() {
        let cases = [
            ("Achievement", EventType::Achievement),
            ("BestiaryEntryUnlocked", EventType::BestiaryUnlocked),
            ("BestiaryEntryCompleted", EventType::BestiaryCompleted),
            ("BossDefeated", EventType::BossDefeated),
            ("LevelUp", EventType::LevelUp),
            ("SkillUp", EventType::SkillUp),
            ("DeathPvE", EventType::DeathPve),
            ("DeathPvP", EventType::DeathPvp),
            ("TreasureFound", EventType::TreasureFound),
        ];
        for (trigger, expected) in cases {
            let name = format!("2026-10-28_214310123_Gui_{trigger}.png");
            assert_eq!(
                parse_in(&name, &offset_hours(0)).unwrap().event_type,
                expected,
                "{trigger}"
            );
        }
    }

    #[test]
    fn ignores_untracked_triggers() {
        for trigger in ["Hotkey", "LowHealth", "ValuableLoot", "PlayerKill", "Nope"] {
            let name = format!("2026-10-28_214310123_Gui_{trigger}.png");
            assert!(parse_in(&name, &offset_hours(0)).is_none(), "{trigger}");
        }
    }

    #[test]
    fn ignores_names_that_are_not_screenshots() {
        for name in [
            "2026-10-28_214310123_Gui_LevelUp.jpg",
            "2026-13-28_214310123_Gui_LevelUp.png",
            "2026-10-28_256310123_Gui_LevelUp.png",
            "2026-10-28_2143_Gui_LevelUp.png",
            "notes.png",
            "2026-10-28_214310123__LevelUp.png",
        ] {
            assert!(parse_in(name, &offset_hours(0)).is_none(), "{name}");
        }
    }

    #[test]
    fn api_names_match_the_server() {
        assert_eq!(
            EventType::BestiaryCompleted.api_name(),
            "BESTIARY_COMPLETED"
        );
        assert_eq!(
            serde_json::to_string(&EventType::DeathPvp).unwrap(),
            "\"DEATH_PVP\""
        );
    }

    #[test]
    fn only_achievements_and_bestiary_want_a_name() {
        assert!(EventType::Achievement.wants_name());
        assert!(EventType::BestiaryUnlocked.wants_name());
        assert!(!EventType::LevelUp.wants_name());
        assert!(!EventType::BossDefeated.wants_name());
    }
}

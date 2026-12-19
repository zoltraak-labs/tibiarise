//! What the tray shows: the status line on top of its menu, which of the
//! pet's three poses is the icon, and the texts of the pet's notifications.
//! Pure decisions, so they are tested here; the shell only draws them.

use chrono::{DateTime, Duration, Utc};

use crate::filename::EventType;

/// How long a boss keeps the pet holding its trophy, and how long without a
/// screenshot lets it nap. The same 30 minutes the status window uses.
pub const POSE_WINDOW: Duration = Duration::minutes(30);

/// The three frames of a `tray_{species}_{body}_{size}` strip, in order.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Pose {
    Normal,
    Trophy,
    Nap,
}

impl Pose {
    /// Which of the strip's square cells holds this pose.
    pub fn cell(self) -> u32 {
        match self {
            Self::Normal => 0,
            Self::Trophy => 1,
            Self::Nap => 2,
        }
    }
}

/// Napping while the no-screenshot warning stands, holding the trophy for 30
/// minutes after a boss, normal otherwise (the same order as the window).
pub fn pose(no_screenshots: bool, last_boss: Option<DateTime<Utc>>, now: DateTime<Utc>) -> Pose {
    if no_screenshots {
        return Pose::Nap;
    }
    match last_boss {
        Some(at) if now - at < POSE_WINDOW => Pose::Trophy,
        _ => Pose::Normal,
    }
}

/// 0 hatchling, 1 young, 2 adult, 3 adult with aura.
pub fn body(stage: &str, aura: bool) -> u32 {
    if aura {
        return 3;
    }
    match stage {
        "young" => 1,
        "adult" => 2,
        _ => 0,
    }
}

/// Name of the bundled strip, e.g. `tray_brie_1_16`. The head at 16 px for a
/// normal-density tray, the whole body at 32 px for a sharper one.
pub fn strip_name(species: &str, stage: &str, aura: bool, size: u32) -> String {
    format!("tray_{species}_{}_{size}", body(stage, aura))
}

/// The tray's icon size for a display scale: Windows draws 16 px at 100%.
pub fn icon_size(scale: f64) -> u32 {
    if scale > 1.25 {
        32
    } else {
        16
    }
}

/// What the app is doing, for the first line of the tray menu.
pub struct Activity {
    pub paired: bool,
    pub paused: bool,
    pub folder_exists: bool,
    pub offline: bool,
    pub queue_len: usize,
}

pub fn status_line(activity: &Activity) -> String {
    if !activity.paired {
        return "Aguardando o pareamento".into();
    }
    let queue = match activity.queue_len {
        0 => "fila vazia".to_string(),
        1 => "1 na fila".to_string(),
        n => format!("{n} na fila"),
    };
    if activity.paused {
        format!("Pausado · {queue}")
    } else if !activity.folder_exists {
        "Pasta de screenshots não encontrada".into()
    } else if activity.offline {
        format!("Sem conexão · {queue}")
    } else {
        format!("Observando · {queue}")
    }
}

/// The notification for a saved event the pet reacts to, as (title, body).
/// None for every other event. `time` is the event's local clock, `HH:MM`.
pub fn notification(
    event: EventType,
    character: &str,
    name: Option<&str>,
    pet_name: Option<&str>,
    time: &str,
) -> Option<(String, String)> {
    let pet = pet_name.map(|name| format!("O {name}"));
    match event {
        EventType::LevelUp => Some((
            format!("Level up salvo · {character}"),
            format!(
                "{} comemorou. +1 faísca no próximo save.",
                pet.unwrap_or_else(|| "Seu pet".into())
            ),
        )),
        EventType::BossDefeated => {
            let boss = name.map(|name| format!("o boss {name}")).unwrap_or_else(|| "um boss".into());
            Some((
                format!("Boss salvo · {character}"),
                format!(
                    "{} viu {boss} derrotado às {time}. Ele come +2 faíscas no próximo save.",
                    pet.unwrap_or_else(|| "Seu pet".into())
                ),
            ))
        }
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(minutes_ago: i64) -> DateTime<Utc> {
        Utc::now() - Duration::minutes(minutes_ago)
    }

    #[test]
    fn the_pet_naps_without_screenshots_even_after_a_boss() {
        assert_eq!(pose(true, Some(at(1)), Utc::now()), Pose::Nap);
    }

    #[test]
    fn a_boss_gives_thirty_minutes_with_the_trophy() {
        assert_eq!(pose(false, Some(at(29)), Utc::now()), Pose::Trophy);
        assert_eq!(pose(false, Some(at(31)), Utc::now()), Pose::Normal);
        assert_eq!(pose(false, None, Utc::now()), Pose::Normal);
    }

    #[test]
    fn poses_follow_the_strip_order() {
        assert_eq!(
            [Pose::Normal, Pose::Trophy, Pose::Nap].map(Pose::cell),
            [0, 1, 2]
        );
    }

    #[test]
    fn the_strip_follows_the_body_and_the_aura() {
        assert_eq!(strip_name("brie", "baby", false, 16), "tray_brie_0_16");
        assert_eq!(strip_name("bo", "young", false, 32), "tray_bo_1_32");
        assert_eq!(strip_name("pipo", "adult", false, 32), "tray_pipo_2_32");
        assert_eq!(strip_name("musgo", "adult", true, 16), "tray_musgo_3_16");
    }

    #[test]
    fn the_icon_size_follows_the_display_scale() {
        assert_eq!(icon_size(1.0), 16);
        assert_eq!(icon_size(1.25), 16);
        assert_eq!(icon_size(1.5), 32);
        assert_eq!(icon_size(2.0), 32);
    }

    fn activity() -> Activity {
        Activity { paired: true, paused: false, folder_exists: true, offline: false, queue_len: 0 }
    }

    #[test]
    fn the_status_line_names_what_the_app_is_doing() {
        assert_eq!(status_line(&activity()), "Observando · fila vazia");
        assert_eq!(status_line(&Activity { queue_len: 3, ..activity() }), "Observando · 3 na fila");
        assert_eq!(status_line(&Activity { queue_len: 1, offline: true, ..activity() }), "Sem conexão · 1 na fila");
        assert_eq!(status_line(&Activity { paused: true, ..activity() }), "Pausado · fila vazia");
        assert_eq!(status_line(&Activity { folder_exists: false, ..activity() }), "Pasta de screenshots não encontrada");
        assert_eq!(status_line(&Activity { paired: false, ..activity() }), "Aguardando o pareamento");
    }

    #[test]
    fn only_level_ups_and_bosses_get_a_notification() {
        let (title, body) =
            notification(EventType::LevelUp, "Drenhx", None, Some("Sir Brie"), "21:15").unwrap();
        assert_eq!(title, "Level up salvo · Drenhx");
        assert_eq!(body, "O Sir Brie comemorou. +1 faísca no próximo save.");
        let (title, body) =
            notification(EventType::BossDefeated, "Drenhx", Some("Drume"), Some("Sir Brie"), "21:14").unwrap();
        assert_eq!(title, "Boss salvo · Drenhx");
        assert!(body.starts_with("O Sir Brie viu o boss Drume derrotado às 21:14."));
        assert!(notification(EventType::SkillUp, "Drenhx", None, None, "21:15").is_none());
        let (_, nameless) = notification(EventType::LevelUp, "Drenhx", None, None, "21:15").unwrap();
        assert!(nameless.starts_with("Seu pet comemorou."));
    }
}

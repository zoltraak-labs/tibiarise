//! Party Live: who in the player's party is connected, and when to warn that
//! someone dropped.
//!
//! The only game information it uses is the Tibia window's TITLE ("Tibia -
//! Eldra"), which the operating system lists for every window. Nothing from
//! the screen is read.

use std::collections::HashMap;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Status {
    Online,
    Offline,
    /// The member has no paired companion, so the site cannot know.
    NoCompanion,
}

/// One member as the site reports it (`GET /api/companion/parties/:id/presence`).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Member {
    pub name: String,
    pub status: Status,
    /// The player's own character: no alert for it.
    #[serde(default, rename = "self")]
    pub is_self: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Notice {
    Dropped(String),
    Back(String),
}

/// The character a Tibia window title is logged in as. The client's title is
/// "Tibia" on the login screen and "Tibia - <character>" in game.
pub fn character_from_title(title: &str) -> Option<String> {
    let name = title.strip_prefix("Tibia - ")?.trim();
    (!name.is_empty()).then(|| name.to_string())
}

/// The character to put in a heartbeat, from the titles of the open Tibia
/// windows: the first logged in, none for a closed client or a login screen.
pub fn heartbeat_character(titles: &[String]) -> Option<String> {
    titles.iter().find_map(|title| character_from_title(title))
}

/// How often a heartbeat is sent when nothing changed. It only has to prove
/// the app is still alive (PC off, network lost); a login or logout is sent
/// at once, as soon as the window title changes.
pub const KEEPALIVE: Duration = Duration::from_secs(5);

/// What was last sent: the character and when.
pub type LastBeat = Option<(Option<String>, Instant)>;

/// Whether to send a heartbeat now: the character changed since the last one,
/// or the keepalive is due. Checked every second against local window titles,
/// so it costs no request.
pub fn should_send(last: &LastBeat, current: &Option<String>, now: Instant) -> bool {
    match last {
        None => true,
        Some((sent, at)) => sent != current || now.duration_since(*at) >= KEEPALIVE,
    }
}

/// Holds off a request that keeps failing. The heartbeat is checked every
/// second and the party every two, so without it a site that is down, or one
/// without the route, would get a request per tick from every open app.
/// Waits double from 5 s up to 5 min, like the event queue.
#[derive(Debug, Default)]
pub struct Retry {
    failures: u32,
    until: Option<Instant>,
}

impl Retry {
    /// Whether the request may go out now.
    pub fn ready(&self, now: Instant) -> bool {
        self.until.map_or(true, |until| now >= until)
    }

    /// The request failed: wait longer before the next one.
    pub fn failed(&mut self, now: Instant) {
        self.until = Some(now + crate::queue::backoff(self.failures));
        self.failures = self.failures.saturating_add(1);
    }

    /// The request went through: back to the normal pace.
    pub fn succeeded(&mut self) {
        *self = Self::default();
    }
}

struct Entry {
    status: Status,
    seen_online: bool,
    offline_since: Option<Instant>,
    alerted: bool,
}

/// Turns the successive party snapshots into alerts.
///
/// A member is reported as dropped once, after they were seen online and then
/// stayed offline for `grace`. A member the app never saw online (it opened
/// while they were already offline) is never reported, and neither is the
/// player.
pub struct Tracker {
    grace: Duration,
    entries: HashMap<String, Entry>,
}

impl Tracker {
    pub fn new(grace: Duration) -> Self {
        Self {
            grace,
            entries: HashMap::new(),
        }
    }

    pub fn set_grace(&mut self, grace: Duration) {
        self.grace = grace;
    }

    /// Forgets everything, for when the player picks another party.
    pub fn reset(&mut self) {
        self.entries.clear();
    }

    pub fn update(&mut self, members: &[Member], now: Instant) -> Vec<Notice> {
        self.entries
            .retain(|name, _| members.iter().any(|member| &member.name == name));
        let mut notices = Vec::new();
        for member in members {
            let entry = self.entries.entry(member.name.clone()).or_insert(Entry {
                status: member.status,
                seen_online: false,
                offline_since: None,
                alerted: false,
            });
            entry.status = member.status;
            match member.status {
                Status::Online => {
                    entry.seen_online = true;
                    entry.offline_since = None;
                    if std::mem::take(&mut entry.alerted) && !member.is_self {
                        notices.push(Notice::Back(member.name.clone()));
                    }
                }
                Status::Offline => {
                    let since = *entry.offline_since.get_or_insert(now);
                    if entry.seen_online
                        && !entry.alerted
                        && !member.is_self
                        && now.duration_since(since) >= self.grace
                    {
                        entry.alerted = true;
                        notices.push(Notice::Dropped(member.name.clone()));
                    }
                }
                Status::NoCompanion => {
                    // They unpaired: there is nothing to warn about.
                    entry.seen_online = false;
                    entry.offline_since = None;
                    entry.alerted = false;
                }
            }
        }
        notices
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn member(name: &str, status: Status) -> Member {
        Member {
            name: name.into(),
            status,
            is_self: false,
        }
    }

    fn party(olifans: Status) -> Vec<Member> {
        vec![
            Member { is_self: true, ..member("Eldra", Status::Online) },
            member("Olifans", olifans),
        ]
    }

    const GRACE: Duration = Duration::from_secs(20);

    #[test]
    fn the_title_gives_the_character_only_in_game() {
        assert_eq!(character_from_title("Tibia - Eldra").as_deref(), Some("Eldra"));
        assert_eq!(character_from_title("Tibia - Kael Thorn ").as_deref(), Some("Kael Thorn"));
        assert_eq!(character_from_title("Tibia"), None);
        assert_eq!(character_from_title("Tibia - "), None);
        assert_eq!(character_from_title("TibiaRise Companion"), None);
    }

    #[test]
    fn a_heartbeat_names_the_first_logged_in_client() {
        let titles = vec!["Tibia".to_string(), "Tibia - Olifans".to_string()];
        assert_eq!(heartbeat_character(&titles).as_deref(), Some("Olifans"));
        assert_eq!(heartbeat_character(&["Tibia".to_string()]), None);
        assert_eq!(heartbeat_character(&[]), None);
    }

    #[test]
    fn a_failing_request_waits_longer_each_time_and_resets_on_success() {
        let t0 = Instant::now();
        let mut retry = Retry::default();
        assert!(retry.ready(t0));
        retry.failed(t0);
        assert!(!retry.ready(t0 + Duration::from_secs(4)));
        assert!(retry.ready(t0 + Duration::from_secs(5)));
        let t1 = t0 + Duration::from_secs(5);
        retry.failed(t1);
        assert!(!retry.ready(t1 + Duration::from_secs(9)));
        assert!(retry.ready(t1 + Duration::from_secs(10)));
        for _ in 0..20 {
            retry.failed(t1);
        }
        assert!(!retry.ready(t1 + Duration::from_secs(299)));
        assert!(retry.ready(t1 + Duration::from_secs(300)));
        retry.succeeded();
        assert!(retry.ready(t1));
    }

    #[test]
    fn a_change_of_character_is_sent_at_once_and_otherwise_only_the_keepalive() {
        let t0 = Instant::now();
        let eldra = Some("Eldra".to_string());
        assert!(should_send(&None, &eldra, t0));
        let last = Some((eldra.clone(), t0));
        // Nothing changed one second later: no request.
        assert!(!should_send(&last, &eldra, t0 + Duration::from_secs(1)));
        assert!(!should_send(&last, &eldra, t0 + KEEPALIVE - Duration::from_millis(1)));
        assert!(should_send(&last, &eldra, t0 + KEEPALIVE));
        // Logging out or switching character is sent immediately.
        assert!(should_send(&last, &None, t0 + Duration::from_secs(1)));
        assert!(should_send(&last, &Some("Olifans".into()), t0 + Duration::from_secs(1)));
        // And a logged-out client stays quiet between keepalives too.
        let out = Some((None, t0));
        assert!(!should_send(&out, &None, t0 + Duration::from_secs(2)));
    }

    #[test]
    fn a_member_seen_online_who_stays_offline_for_the_grace_is_reported_once() {
        let mut tracker = Tracker::new(GRACE);
        let t0 = Instant::now();
        assert!(tracker.update(&party(Status::Online), t0).is_empty());
        let drop_at = t0 + Duration::from_secs(5);
        assert!(tracker.update(&party(Status::Offline), drop_at).is_empty());
        let almost = drop_at + Duration::from_secs(19);
        assert!(tracker.update(&party(Status::Offline), almost).is_empty());
        let due = drop_at + GRACE;
        assert_eq!(
            tracker.update(&party(Status::Offline), due),
            vec![Notice::Dropped("Olifans".into())]
        );
        // Still offline later: no second alert.
        assert!(tracker
            .update(&party(Status::Offline), due + Duration::from_secs(60))
            .is_empty());
    }

    #[test]
    fn a_blip_shorter_than_the_grace_is_not_reported() {
        let mut tracker = Tracker::new(GRACE);
        let t0 = Instant::now();
        tracker.update(&party(Status::Online), t0);
        tracker.update(&party(Status::Offline), t0 + Duration::from_secs(5));
        let back = t0 + Duration::from_secs(15);
        assert!(tracker.update(&party(Status::Online), back).is_empty());
        // The next drop starts its own clock.
        tracker.update(&party(Status::Offline), back + Duration::from_secs(5));
        assert!(tracker
            .update(&party(Status::Offline), back + Duration::from_secs(10))
            .is_empty());
    }

    #[test]
    fn coming_back_after_an_alert_is_announced() {
        let mut tracker = Tracker::new(GRACE);
        let t0 = Instant::now();
        tracker.update(&party(Status::Online), t0);
        tracker.update(&party(Status::Offline), t0);
        tracker.update(&party(Status::Offline), t0 + GRACE);
        assert_eq!(
            tracker.update(&party(Status::Online), t0 + GRACE + Duration::from_secs(10)),
            vec![Notice::Back("Olifans".into())]
        );
    }

    #[test]
    fn someone_already_offline_when_the_app_started_is_never_reported() {
        let mut tracker = Tracker::new(GRACE);
        let t0 = Instant::now();
        assert!(tracker.update(&party(Status::Offline), t0).is_empty());
        assert!(tracker
            .update(&party(Status::Offline), t0 + Duration::from_secs(300))
            .is_empty());
    }

    #[test]
    fn the_player_and_members_without_a_companion_are_never_reported() {
        let mut tracker = Tracker::new(GRACE);
        let t0 = Instant::now();
        let mut members = party(Status::NoCompanion);
        tracker.update(&members, t0);
        members[0].status = Status::Offline;
        assert!(tracker.update(&members, t0 + Duration::from_secs(120)).is_empty());
        // Unpairing mid-session clears the alert state.
        let mut tracker = Tracker::new(GRACE);
        tracker.update(&party(Status::Online), t0);
        tracker.update(&party(Status::NoCompanion), t0 + Duration::from_secs(1));
        assert!(tracker
            .update(&party(Status::Offline), t0 + Duration::from_secs(100))
            .is_empty());
    }

    #[test]
    fn leaving_the_party_and_changing_it_forget_the_old_state() {
        let mut tracker = Tracker::new(GRACE);
        let t0 = Instant::now();
        tracker.update(&party(Status::Online), t0);
        tracker.update(&[member("Eldra", Status::Online)], t0 + Duration::from_secs(1));
        // Olifans left and came back as a stranger: not "seen online" any more.
        tracker.update(&party(Status::Offline), t0 + Duration::from_secs(2));
        assert!(tracker.update(&party(Status::Offline), t0 + GRACE * 2).is_empty());
        tracker.reset();
        assert!(tracker.update(&party(Status::Offline), t0 + GRACE * 3).is_empty());
    }

    #[test]
    fn members_parse_from_the_site_shape() {
        let json = r#"[{"name":"Eldra","status":"online","self":true},{"name":"Kael","status":"noCompanion","self":false}]"#;
        let members: Vec<Member> = serde_json::from_str(json).unwrap();
        assert_eq!(members[0], Member { name: "Eldra".into(), status: Status::Online, is_self: true });
        assert_eq!(members[1].status, Status::NoCompanion);
    }
}

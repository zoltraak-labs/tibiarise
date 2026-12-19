//! Events waiting to reach tibiarise. Kept on disk so nothing is lost while
//! the PC is offline or the app restarts.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::Duration;

use anyhow::Result;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::filename::EventType;

pub const BATCH_SIZE: usize = 50;
const MAX_BACKOFF: Duration = Duration::from_secs(300);

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueuedEvent {
    pub character_name: String,
    #[serde(rename = "type")]
    pub event_type: EventType,
    pub occurred_at: DateTime<Utc>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub backfill: bool,
}

/// What the server said about one event.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(tag = "status", rename_all = "lowercase")]
pub enum EventStatus {
    Accepted,
    Duplicate,
    Rejected { reason: String },
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SendError {
    /// The token stopped working: the device was disconnected.
    Unauthorized,
    /// Network trouble, a 5xx or a rate limit: try again later.
    Retry,
}

pub trait EventSender {
    fn send(&self, batch: &[QueuedEvent]) -> Result<Vec<EventStatus>, SendError>;
}

#[derive(Debug, Default, PartialEq, Eq)]
pub struct FlushReport {
    pub sent: usize,
    pub accepted: Vec<QueuedEvent>,
    pub rejected: Vec<(QueuedEvent, String)>,
}

/// A JSON-lines file of events, oldest in-game time first.
pub struct EventQueue {
    path: PathBuf,
    items: Vec<QueuedEvent>,
}

impl EventQueue {
    pub fn open(path: impl Into<PathBuf>) -> Self {
        let path = path.into();
        let items = fs::read_to_string(&path)
            .map(|text| {
                text.lines()
                    .filter_map(|line| serde_json::from_str(line).ok())
                    .collect()
            })
            .unwrap_or_default();
        let mut queue = Self { path, items };
        queue.sort();
        queue
    }

    pub fn len(&self) -> usize {
        self.items.len()
    }

    pub fn is_empty(&self) -> bool {
        self.items.is_empty()
    }

    pub fn push(&mut self, event: QueuedEvent) -> Result<()> {
        self.push_all(vec![event])
    }

    pub fn push_all(&mut self, events: Vec<QueuedEvent>) -> Result<()> {
        self.items.extend(events);
        self.sort();
        self.save()
    }

    fn sort(&mut self) {
        self.items.sort_by_key(|event| event.occurred_at);
    }

    fn save(&self) -> Result<()> {
        if let Some(dir) = self.path.parent() {
            fs::create_dir_all(dir)?;
        }
        let temp = self.path.with_extension("tmp");
        let mut file = fs::File::create(&temp)?;
        for item in &self.items {
            writeln!(file, "{}", serde_json::to_string(item)?)?;
        }
        file.sync_all()?;
        fs::rename(&temp, &self.path)?;
        Ok(())
    }

    /// Sends everything in batches, oldest first. Every item the server
    /// answered for leaves the queue; on an error the rest stays for later.
    pub fn flush(&mut self, sender: &dyn EventSender) -> Result<FlushReport, SendError> {
        let mut report = FlushReport::default();
        while !self.items.is_empty() {
            let take = self.items.len().min(BATCH_SIZE);
            let batch: Vec<QueuedEvent> = self.items[..take].to_vec();
            let statuses = sender.send(&batch)?;
            for (event, status) in batch.into_iter().zip(statuses) {
                match status {
                    EventStatus::Accepted => report.accepted.push(event),
                    EventStatus::Duplicate => {}
                    EventStatus::Rejected { reason } => report.rejected.push((event, reason)),
                }
            }
            self.items.drain(..take);
            report.sent += take;
            if self.save().is_err() {
                log::warn!("could not save the queue at {}", self.path.display());
            }
        }
        Ok(report)
    }

    pub fn path(&self) -> &Path {
        &self.path
    }
}

/// Wait before retry number `attempt` (0-based): 5s, 10s, 20s… up to 5 min.
pub fn backoff(attempt: u32) -> Duration {
    let seconds = 5u64.saturating_mul(1u64 << attempt.min(16));
    Duration::from_secs(seconds).min(MAX_BACKOFF)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    fn event(minute: u32, character: &str) -> QueuedEvent {
        QueuedEvent {
            character_name: character.into(),
            event_type: EventType::LevelUp,
            occurred_at: DateTime::parse_from_rfc3339(&format!("2026-10-28T21:{minute:02}:00Z"))
                .unwrap()
                .with_timezone(&Utc),
            name: None,
            backfill: false,
        }
    }

    struct FakeSender {
        batches: RefCell<Vec<Vec<QueuedEvent>>>,
        answer: Box<dyn Fn(&QueuedEvent) -> EventStatus>,
        fail_with: Option<SendError>,
    }

    impl FakeSender {
        fn accepting() -> Self {
            Self {
                batches: RefCell::new(vec![]),
                answer: Box::new(|_| EventStatus::Accepted),
                fail_with: None,
            }
        }
    }

    impl EventSender for FakeSender {
        fn send(&self, batch: &[QueuedEvent]) -> Result<Vec<EventStatus>, SendError> {
            if let Some(error) = &self.fail_with {
                return Err(error.clone());
            }
            self.batches.borrow_mut().push(batch.to_vec());
            Ok(batch.iter().map(|e| (self.answer)(e)).collect())
        }
    }

    #[test]
    fn events_are_sent_oldest_first_and_survive_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("queue.jsonl");
        let mut queue = EventQueue::open(&path);
        queue.push(event(44, "Gui")).unwrap();
        queue.push(event(43, "Gui")).unwrap();
        drop(queue);

        let mut reopened = EventQueue::open(&path);
        assert_eq!(reopened.len(), 2);
        let sender = FakeSender::accepting();
        reopened.flush(&sender).unwrap();
        let sent = &sender.batches.borrow()[0];
        assert_eq!(sent[0].occurred_at.format("%M").to_string(), "43");
        assert!(reopened.is_empty());
        assert!(EventQueue::open(&path).is_empty());
    }

    #[test]
    fn events_queued_out_of_order_are_sent_oldest_first_without_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let mut queue = EventQueue::open(dir.path().join("q.jsonl"));
        queue.push(event(44, "Gui")).unwrap();
        queue.push_all(vec![event(46, "Gui"), event(42, "Gui")]).unwrap();
        queue.push(event(43, "Gui")).unwrap();
        let sender = FakeSender::accepting();
        queue.flush(&sender).unwrap();
        let minutes: Vec<String> = sender.batches.borrow()[0]
            .iter()
            .map(|event| event.occurred_at.format("%M").to_string())
            .collect();
        assert_eq!(minutes, ["42", "43", "44", "46"]);
    }

    #[test]
    fn batches_hold_at_most_fifty_events() {
        let dir = tempfile::tempdir().unwrap();
        let mut queue = EventQueue::open(dir.path().join("q.jsonl"));
        queue
            .push_all((0..120).map(|i| event((i % 60) as u32, "Gui")).collect())
            .unwrap();
        let sender = FakeSender::accepting();
        let report = queue.flush(&sender).unwrap();
        let sizes: Vec<_> = sender.batches.borrow().iter().map(Vec::len).collect();
        assert_eq!(sizes, vec![50, 50, 20]);
        assert_eq!(report.sent, 120);
    }

    #[test]
    fn every_answered_status_leaves_the_queue() {
        let dir = tempfile::tempdir().unwrap();
        let mut queue = EventQueue::open(dir.path().join("q.jsonl"));
        queue
            .push_all(vec![event(1, "Gui"), event(2, "Dup"), event(3, "Other")])
            .unwrap();
        let sender = FakeSender {
            batches: RefCell::new(vec![]),
            answer: Box::new(|e| match e.character_name.as_str() {
                "Gui" => EventStatus::Accepted,
                "Dup" => EventStatus::Duplicate,
                _ => EventStatus::Rejected {
                    reason: "not_verified".into(),
                },
            }),
            fail_with: None,
        };
        let report = queue.flush(&sender).unwrap();
        assert!(queue.is_empty());
        assert_eq!(report.accepted.len(), 1);
        assert_eq!(report.rejected[0].1, "not_verified");
    }

    #[test]
    fn errors_keep_the_events_for_later() {
        let dir = tempfile::tempdir().unwrap();
        let mut queue = EventQueue::open(dir.path().join("q.jsonl"));
        queue.push(event(1, "Gui")).unwrap();
        for error in [SendError::Retry, SendError::Unauthorized] {
            let expected = error.clone();
            let sender = FakeSender {
                batches: RefCell::new(vec![]),
                answer: Box::new(|_| EventStatus::Accepted),
                fail_with: Some(error),
            };
            assert_eq!(queue.flush(&sender), Err(expected));
            assert_eq!(queue.len(), 1);
        }
    }

    #[test]
    fn the_wire_format_matches_the_server() {
        let mut e = event(43, "Gui");
        e.name = Some("Alumni".into());
        e.event_type = EventType::Achievement;
        assert_eq!(
            serde_json::to_string(&e).unwrap(),
            r#"{"characterName":"Gui","type":"ACHIEVEMENT","occurredAt":"2026-10-28T21:43:00Z","name":"Alumni"}"#
        );
        e.backfill = true;
        assert!(serde_json::to_string(&e)
            .unwrap()
            .ends_with(r#""backfill":true}"#));
    }

    #[test]
    fn backoff_doubles_up_to_five_minutes() {
        assert_eq!(backoff(0), Duration::from_secs(5));
        assert_eq!(backoff(1), Duration::from_secs(10));
        assert_eq!(backoff(3), Duration::from_secs(40));
        assert_eq!(backoff(10), Duration::from_secs(300));
        assert_eq!(backoff(99), Duration::from_secs(300));
    }
}

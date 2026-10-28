//! What the app knows right now, and the snapshot the windows render.

use std::collections::VecDeque;
use std::path::PathBuf;
use std::time::Instant;

use chrono::{DateTime, Utc};
use serde::Serialize;
use tibiarise_companion_core::api::{Account, PairingStart};
use tibiarise_companion_core::backfill::CharacterCount;
use tibiarise_companion_core::filename::{EventType, ScreenshotEvent};
use tibiarise_companion_core::settings::Settings;

const RECENT_LIMIT: usize = 30;
const NO_SCREENSHOT_HINT_AFTER: std::time::Duration = std::time::Duration::from_secs(30 * 60);

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentEvent {
    pub character: String,
    #[serde(rename = "type")]
    pub event_type: EventType,
    pub name: Option<String>,
    pub occurred_at: DateTime<Utc>,
    /// queued, sent, rejected
    pub status: String,
    pub reason: Option<String>,
}

#[derive(Clone, Debug, Default)]
pub enum Phase {
    #[default]
    Starting,
    Pairing(PairingStart),
    Ready,
}

#[derive(Default)]
pub struct Inner {
    pub settings: Settings,
    pub phase: Phase,
    pub account: Option<Account>,
    pub token: Option<String>,
    pub folder: Option<PathBuf>,
    pub watching: bool,
    pub watching_since: Option<Instant>,
    pub last_screenshot_at: Option<DateTime<Utc>>,
    pub recent: VecDeque<RecentEvent>,
    pub queue_len: usize,
    pub offline: bool,
    pub ocr_engines: Vec<String>,
    pub backfill_counts: Option<Vec<CharacterCount>>,
    pub backfill_events: Vec<(PathBuf, ScreenshotEvent)>,
    pub backfill_progress: Option<(usize, usize)>,
    pub unverified: Vec<String>,
    pub pending_hunt: Option<String>,
}

impl Inner {
    pub fn remember(&mut self, event: RecentEvent) {
        self.recent.push_front(event);
        self.recent.truncate(RECENT_LIMIT);
    }

    pub fn mark(&mut self, character: &str, event_type: EventType, occurred_at: DateTime<Utc>, status: &str, reason: Option<String>) {
        if let Some(item) = self.recent.iter_mut().find(|item| {
            item.character == character && item.event_type == event_type && item.occurred_at == occurred_at
        }) {
            item.status = status.to_string();
            item.reason = reason;
        }
    }

    pub fn snapshot(&self, version: &str, server_url: &str) -> UiState {
        let folder_exists = self.folder.as_ref().is_some_and(|folder| folder.is_dir());
        let hint = if self.folder.is_none() || !folder_exists {
            Some("noFolder")
        } else if self.last_screenshot_at.is_none()
            && self
                .watching_since
                .is_some_and(|since| since.elapsed() > NO_SCREENSHOT_HINT_AFTER)
        {
            Some("noScreenshots")
        } else if self.offline {
            Some("offline")
        } else {
            None
        };

        UiState {
            phase: match &self.phase {
                Phase::Starting => "starting",
                Phase::Pairing(_) => "pairing",
                Phase::Ready => "ready",
            },
            pairing_code: match &self.phase {
                Phase::Pairing(start) => Some(start.code.clone()),
                _ => None,
            },
            pairing_expires_at: match &self.phase {
                Phase::Pairing(start) => Some(start.expires_at.clone()),
                _ => None,
            },
            account: self.account.clone(),
            folder: self.folder.as_ref().map(|folder| folder.display().to_string()),
            folder_exists,
            watching: self.watching && !self.settings.paused,
            paused: self.settings.paused,
            clipboard_enabled: self.settings.clipboard_enabled,
            queue_len: self.queue_len,
            last_screenshot_at: self.last_screenshot_at,
            recent: self.recent.iter().cloned().collect(),
            ocr_engines: self.ocr_engines.clone(),
            backfill: self.backfill_counts.clone(),
            backfill_progress: self.backfill_progress,
            unverified: self.unverified.clone(),
            hint,
            version: version.to_string(),
            server_url: server_url.to_string(),
        }
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UiState {
    pub phase: &'static str,
    pub pairing_code: Option<String>,
    pub pairing_expires_at: Option<String>,
    pub account: Option<Account>,
    pub folder: Option<String>,
    pub folder_exists: bool,
    pub watching: bool,
    pub paused: bool,
    pub clipboard_enabled: bool,
    pub queue_len: usize,
    pub last_screenshot_at: Option<DateTime<Utc>>,
    pub recent: Vec<RecentEvent>,
    pub ocr_engines: Vec<String>,
    pub backfill: Option<Vec<CharacterCount>>,
    pub backfill_progress: Option<(usize, usize)>,
    pub unverified: Vec<String>,
    pub hint: Option<&'static str>,
    pub version: String,
    pub server_url: String,
}

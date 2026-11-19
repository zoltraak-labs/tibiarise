//! Party Live: the heartbeat, the party status, the alert sound and the
//! optional overlay window.
//!
//! The decisions (what a heartbeat carries, when a drop is announced) are in
//! `core::live`. This file only runs the timer, calls the site, and opens the
//! overlay. Like `runtime.rs` it needs a Tauri `AppHandle`, so it is covered
//! by manual UAT (`WINDOWS-UAT.md`).

use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder,
};
use tibiarise_companion_core::api::ApiError;
use tibiarise_companion_core::live::{
    heartbeat_character, should_send, LastBeat, Member, Notice, Retry, Tracker,
};
use tibiarise_companion_core::mirror::thumbnail::tibia_titles;
use tibiarise_companion_core::sound::{self, Cue};

use crate::runtime::Companion;

/// How often the party is read. A drop is seen within this plus the player's
/// tolerance.
const POLL: Duration = Duration::from_secs(2);
/// How often the local window titles are checked. No request is made unless
/// the character changed or the keepalive is due.
const WATCH: Duration = Duration::from_secs(1);
const OVERLAY: &str = "live";
const OVERLAY_WIDTH: u32 = 260;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveView {
    pub party_id: Option<String>,
    pub members: Vec<Member>,
    /// "offline" when the site cannot be reached.
    pub error: Option<&'static str>,
    pub share: bool,
    pub alert: bool,
    pub volume: u8,
    pub grace_secs: u32,
    pub opacity: u8,
    pub locked: bool,
    pub overlay: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LivePatch {
    /// `Some(None)` clears the party.
    #[serde(default, deserialize_with = "double_option")]
    pub party_id: Option<Option<String>>,
    pub share: Option<bool>,
    pub alert: Option<bool>,
    pub volume: Option<u8>,
    pub grace_secs: Option<u32>,
    pub opacity: Option<u8>,
    pub locked: Option<bool>,
    pub overlay: Option<bool>,
}

fn double_option<'de, D, T>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

#[derive(Clone, Serialize)]
struct Alert {
    kind: &'static str,
    name: String,
}

struct State {
    members: Vec<Member>,
    tracker: Tracker,
    error: Option<&'static str>,
    party: Option<String>,
    last_beat: LastBeat,
    beat_retry: Retry,
    party_retry: Retry,
    overlay_height: u32,
}

pub struct LiveHost {
    handle: AppHandle,
    companion: Arc<Companion>,
    state: Mutex<State>,
    wake: Mutex<Sender<()>>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl LiveHost {
    pub fn start(handle: AppHandle, companion: Arc<Companion>) -> Arc<Self> {
        let (wake, woken) = channel();
        let grace = Duration::from_secs(u64::from(companion.lock().settings.live_grace_secs));
        let host = Arc::new(Self {
            handle,
            companion,
            state: Mutex::new(State {
                members: Vec::new(),
                tracker: Tracker::new(grace),
                error: None,
                party: None,
                last_beat: None,
                beat_retry: Retry::default(),
                party_retry: Retry::default(),
                overlay_height: 0,
            }),
            wake: Mutex::new(wake),
        });
        let watcher = host.clone();
        thread::spawn(move || loop {
            watcher.beat();
            thread::sleep(WATCH);
        });
        let worker = host.clone();
        thread::spawn(move || loop {
            worker.tick();
            match woken.recv_timeout(POLL) {
                Ok(()) | Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => return,
            }
        });
        host
    }

    pub fn view(&self) -> LiveView {
        let settings = self.companion.lock().settings.clone();
        let state = lock(&self.state);
        LiveView {
            party_id: settings.live_party_id,
            members: state.members.clone(),
            error: state.error,
            share: settings.live_share,
            alert: settings.live_alert,
            volume: settings.live_volume,
            grace_secs: settings.live_grace_secs,
            opacity: settings.live_opacity,
            locked: settings.live_locked,
            overlay: settings.live_overlay,
        }
    }

    fn emit(&self) {
        let _ = self.handle.emit("live-changed", self.view());
    }

    /// Runs the loop now instead of waiting for the next tick.
    pub fn refresh(&self) {
        let _ = lock(&self.wake).send(());
    }

    pub fn patch(&self, patch: LivePatch) -> LiveView {
        {
            let mut inner = self.companion.lock();
            let settings = &mut inner.settings;
            if let Some(party) = patch.party_id {
                settings.live_party_id = party;
            }
            if let Some(share) = patch.share {
                settings.live_share = share;
            }
            if let Some(alert) = patch.alert {
                settings.live_alert = alert;
            }
            if let Some(volume) = patch.volume {
                settings.live_volume = volume.min(100);
            }
            if let Some(secs) = patch.grace_secs {
                settings.live_grace_secs = secs.clamp(0, 300);
            }
            if let Some(opacity) = patch.opacity {
                settings.live_opacity = opacity.clamp(30, 100);
            }
            if let Some(locked) = patch.locked {
                settings.live_locked = locked;
            }
            if let Some(overlay) = patch.overlay {
                settings.live_overlay = overlay;
            }
        }
        self.companion.save_settings();
        {
            let grace = self.companion.lock().settings.live_grace_secs;
            let mut state = lock(&self.state);
            state.tracker.set_grace(Duration::from_secs(u64::from(grace)));
            if self.companion.lock().settings.live_party_id != state.party {
                state.tracker.reset();
                state.members.clear();
                state.error = None;
            }
        }
        self.refresh();
        self.emit();
        self.view()
    }

    pub fn moved(&self, x: i32, y: i32) {
        self.companion.lock().settings.live_position = Some((x, y));
        self.companion.save_settings();
    }

    /// Every second: looks at the local Tibia window titles and sends a
    /// heartbeat only when the character changed or the keepalive is due.
    fn beat(&self) {
        let (paired, share) = {
            let inner = self.companion.lock();
            (inner.token.is_some(), inner.settings.live_share)
        };
        if !paired || !share {
            lock(&self.state).last_beat = None;
            return;
        }
        let character = heartbeat_character(&tibia_titles());
        let now = Instant::now();
        {
            let state = lock(&self.state);
            if !state.beat_retry.ready(now) || !should_send(&state.last_beat, &character, now) {
                return;
            }
        }
        match self.companion.api().send_presence(character.as_deref()) {
            Ok(()) => {
                let mut state = lock(&self.state);
                state.last_beat = Some((character, now));
                state.beat_retry.succeeded();
            }
            Err(ApiError::Unauthorized) => self.companion.unpaired(),
            Err(error) => {
                log::debug!("heartbeat failed: {error}");
                lock(&self.state).beat_retry.failed(now);
            }
        }
    }

    /// Every couple of seconds: reads the party and announces drops.
    fn tick(&self) {
        let (paired, settings) = {
            let inner = self.companion.lock();
            (inner.token.is_some(), inner.settings.clone())
        };
        if !paired {
            self.close_overlay();
            return;
        }
        let api = self.companion.api();

        let Some(party) = settings.live_party_id.clone() else {
            {
                let mut state = lock(&self.state);
                state.party = None;
                state.members.clear();
                state.error = None;
            }
            self.close_overlay();
            self.emit();
            return;
        };

        let now = Instant::now();
        if !lock(&self.state).party_retry.ready(now) {
            return;
        }
        let mut notices = Vec::new();
        match api.party_presence(&party) {
            Ok(members) => {
                let mut state = lock(&self.state);
                state.party_retry.succeeded();
                if state.party.as_deref() != Some(party.as_str()) {
                    state.tracker.reset();
                    state.party = Some(party.clone());
                }
                notices = state.tracker.update(&members, now);
                state.members = members;
                state.error = None;
            }
            Err(ApiError::Unauthorized) => {
                self.companion.unpaired();
                return;
            }
            Err(ApiError::NotInParty) => {
                // The player left the party or it was closed. The choice is
                // kept so a hiccup never turns Party Live off on its own;
                // the page says why the list is empty.
                let mut state = lock(&self.state);
                state.party_retry.succeeded();
                state.members.clear();
                state.error = Some("notInParty");
            }
            // Anything else, a plain 404 included (a site without this
            // route), is waited out with the last list on screen, asking
            // less and less often until the site answers again.
            Err(_) => {
                let mut state = lock(&self.state);
                state.error = Some("offline");
                state.party_retry.failed(now);
            }
        }

        if settings.live_overlay {
            self.show_overlay(&settings);
        } else {
            self.close_overlay();
        }
        self.emit();
        for notice in notices {
            let (alert, cue) = match notice {
                Notice::Dropped(name) => (Alert { kind: "dropped", name }, Cue::Dropped),
                Notice::Back(name) => (Alert { kind: "back", name }, Cue::Back),
            };
            if settings.live_alert {
                sound::play(cue, settings.live_volume);
            }
            let _ = self.handle.emit("live-alert", alert);
        }
    }

    fn close_overlay(&self) {
        if let Some(window) = self.handle.get_webview_window(OVERLAY) {
            let _ = window.close();
        }
    }

    fn show_overlay(&self, settings: &tibiarise_companion_core::settings::Settings) {
        let rows = lock(&self.state).members.len().max(1) as u32;
        let height = 64 + rows * 28;
        let window = match self.handle.get_webview_window(OVERLAY) {
            Some(window) => window,
            None => {
                let (x, y) = settings.live_position.unwrap_or_else(|| {
                    let right = self
                        .handle
                        .primary_monitor()
                        .ok()
                        .flatten()
                        .map_or(1920, |monitor| monitor.size().width as i32);
                    (right - OVERLAY_WIDTH as i32 - 24, 24)
                });
                let built = WebviewWindowBuilder::new(
                    &self.handle,
                    OVERLAY,
                    WebviewUrl::App("index.html?view=live".into()),
                )
                .title("Party Live")
                .inner_size(f64::from(OVERLAY_WIDTH), f64::from(height))
                .decorations(false)
                .resizable(false)
                .maximizable(false)
                .minimizable(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .shadow(false)
                .focused(false)
                .visible(false)
                .background_color(tauri::window::Color(22, 23, 26, 255))
                .build();
                match built {
                    Ok(window) => {
                        // Positions are stored in physical pixels, as the
                        // Moved event reports them.
                        let _ = window.set_position(PhysicalPosition::new(x, y));
                        if crate::overlays::visible(&self.handle) {
                            let _ = window.show();
                        }
                        window
                    }
                    Err(error) => {
                        log::error!("could not open the Party Live overlay: {error}");
                        return;
                    }
                }
            }
        };
        let _ = window.set_ignore_cursor_events(settings.live_locked);
        let mut state = lock(&self.state);
        if state.overlay_height != height {
            state.overlay_height = height;
            let _ = window.set_size(PhysicalSize::new(OVERLAY_WIDTH, height));
        }
    }
}

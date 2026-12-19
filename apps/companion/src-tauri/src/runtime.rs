//! The background work: pairing, watching the screenshots folder, reading
//! names, and sending events. Windows only render what this decides.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use std::time::{Duration, Instant};

use tauri::path::BaseDirectory;
use tauri::{AppHandle, Emitter, Manager};
use tibiarise_companion_core::api::{Api, ApiError, HuntSaveResult, ProfitInput, SaveFailure};
use tibiarise_companion_core::backfill;
use tibiarise_companion_core::clipboard::{self, SessionKind};
use tibiarise_companion_core::credentials::Credentials;
use tibiarise_companion_core::filename::{self, ScreenshotEvent};
use tibiarise_companion_core::ocr::{self, OcrEngine, OcrsEngine};
use tibiarise_companion_core::pairing::{self, PairingState};
use tibiarise_companion_core::queue::{backoff, EventQueue, QueuedEvent, SendError};
use tibiarise_companion_core::settings::{preferred_hunt_name, Settings};
use tibiarise_companion_core::watcher::{self, WatchHandle};

use crate::state::{Inner, Phase, RecentEvent, UiState};

const PAIRING_POLL: Duration = Duration::from_secs(3);
const SYNC_IDLE: Duration = Duration::from_secs(30);
const ACCOUNT_REFRESH: Duration = Duration::from_secs(10 * 60);

pub struct Companion {
    pub handle: AppHandle,
    inner: Mutex<Inner>,
    queue: Mutex<EventQueue>,
    settings_path: PathBuf,
    server_url: String,
    version: String,
    credentials: Credentials,
    engines: Vec<Box<dyn OcrEngine>>,
    wake_sync: Mutex<Sender<()>>,
    screenshots: Mutex<Option<Sender<PathBuf>>>,
    watch_handle: Mutex<Option<WatchHandle>>,
    pairing_running: AtomicBool,
    pub clipboard_enabled: Arc<AtomicBool>,
}

fn load_engines(handle: &AppHandle) -> Vec<Box<dyn OcrEngine>> {
    let mut engines: Vec<Box<dyn OcrEngine>> = Vec::new();
    match handle.path().resolve("models", BaseDirectory::Resource) {
        Ok(dir) => match OcrsEngine::load(&dir) {
            Ok(engine) => engines.push(Box::new(engine)),
            Err(error) => log::warn!("ocrs unavailable: {error:#}"),
        },
        Err(error) => log::warn!("no resource dir: {error}"),
    }
    #[cfg(windows)]
    if let Some(engine) = ocr::WindowsOcrEngine::available() {
        engines.push(Box::new(engine));
    }
    engines
}

impl Companion {
    pub fn start(handle: AppHandle) -> Arc<Self> {
        let data_dir = handle
            .path()
            .app_data_dir()
            .unwrap_or_else(|_| std::env::temp_dir().join("tibiarise-companion"));
        let settings_path = data_dir.join("settings.json");
        let settings = Settings::load(&settings_path);
        let server_url = std::env::var("TIBIARISE_SERVER_URL")
            .ok()
            .or_else(|| settings.server_url.clone())
            .unwrap_or_else(|| tibiarise_companion_core::api::DEFAULT_BASE_URL.to_string());
        let credentials = Credentials::for_server(&server_url);
        let engines = load_engines(&handle);
        let queue = EventQueue::open(data_dir.join("queue.jsonl"));
        let (wake_tx, wake_rx) = mpsc::channel();

        let inner = Inner {
            folder: settings
                .screenshots_dir
                .clone()
                .or_else(watcher::default_screenshots_dir),
            token: credentials.load(),
            ocr_engines: engines.iter().map(|e| e.name().to_string()).collect(),
            queue_len: queue.len(),
            settings,
            ..Default::default()
        };
        let clipboard_enabled = Arc::new(AtomicBool::new(inner.settings.clipboard_enabled));

        let companion = Arc::new(Self {
            version: handle.package_info().version.to_string(),
            handle,
            inner: Mutex::new(inner),
            queue: Mutex::new(queue),
            settings_path,
            server_url,
            credentials,
            engines,
            wake_sync: Mutex::new(wake_tx),
            screenshots: Mutex::new(None),
            watch_handle: Mutex::new(None),
            pairing_running: AtomicBool::new(false),
            clipboard_enabled,
        });

        let sync = companion.clone();
        thread::spawn(move || sync.sync_loop(wake_rx));

        let listener = companion.clone();
        clipboard::listen(companion.clipboard_enabled.clone(), move |text, kind| {
            listener.offer_hunt(text, kind)
        });

        if companion.lock().token.is_some() {
            let ready = companion.clone();
            thread::spawn(move || ready.on_paired());
        } else {
            companion.begin_pairing();
        }
        companion
    }

    pub fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(|poison| poison.into_inner())
    }

    pub fn api(&self) -> Api {
        Api::new(&self.server_url, &self.version).with_token(self.lock().token.clone())
    }

    pub fn snapshot(&self) -> UiState {
        self.lock().snapshot(&self.version, &self.server_url)
    }

    pub fn site_url(&self) -> &str {
        &self.server_url
    }

    /// Tells every window to re-read the state.
    pub fn changed(&self) {
        let _ = self.handle.emit("state-changed", ());
        crate::tray::refresh(&self.handle);
    }

    /// A level up or a boss the site just accepted: the pet says so in a
    /// Windows notification, if the player keeps the pet on. Imported history
    /// and events that waited out a long offline stay quiet.
    fn celebrate(&self, event: &QueuedEvent) {
        if event.backfill || chrono::Utc::now() - event.occurred_at > chrono::Duration::minutes(10) {
            return;
        }
        let pet = {
            let inner = self.lock();
            if !inner.settings.show_pet {
                return;
            }
            match inner.account.as_ref().and_then(|account| account.pet.as_ref()) {
                Some(pet) => pet.name.clone(),
                None => return,
            }
        };
        let clock = event.occurred_at.with_timezone(&chrono::Local).format("%H:%M").to_string();
        let Some((title, body)) = tibiarise_companion_core::tray::notification(
            event.event_type,
            &event.character_name,
            event.name.as_deref(),
            pet.as_deref(),
            &clock,
        ) else {
            return;
        };
        use tauri_plugin_notification::NotificationExt as _;
        if let Err(error) = self.handle.notification().builder().title(title).body(body).show() {
            log::warn!("could not show the notification: {error}");
        }
    }

    pub fn save_settings(&self) {
        let settings = self.lock().settings.clone();
        if let Err(error) = settings.save(&self.settings_path) {
            log::warn!("could not save settings: {error:#}");
        }
    }

    // --- pairing --------------------------------------------------------

    pub fn begin_pairing(self: &Arc<Self>) {
        if self.pairing_running.swap(true, Ordering::SeqCst) {
            return;
        }
        let me = self.clone();
        thread::spawn(move || {
            me.pairing_loop();
            me.pairing_running.store(false, Ordering::SeqCst);
        });
    }

    fn pairing_loop(self: &Arc<Self>) {
        let api = Api::new(&self.server_url, &self.version);
        let mut state = loop {
            match api.start_pairing() {
                Ok(start) => break PairingState::Waiting(start),
                Err(error) => {
                    log::warn!("pairing start failed: {error}");
                    self.lock().offline = true;
                    self.changed();
                    thread::sleep(Duration::from_secs(10));
                }
            }
        };
        loop {
            {
                let mut inner = self.lock();
                inner.offline = false;
                inner.phase = match &state {
                    PairingState::Waiting(start) => Phase::Pairing(start.clone()),
                    PairingState::Paired => Phase::Ready,
                };
            }
            self.changed();
            if state == PairingState::Paired {
                self.lock().token = self.credentials.load();
                self.on_paired();
                return;
            }
            thread::sleep(PAIRING_POLL);
            match pairing::step(&state, &api, &self.credentials) {
                Ok(next) => state = next,
                Err(error) => {
                    log::warn!("pairing poll failed: {error}");
                    self.lock().offline = true;
                    self.changed();
                }
            }
        }
    }

    /// The device token stopped working: forget it and show a new code.
    pub fn unpaired(self: &Arc<Self>) {
        self.credentials.clear();
        {
            let mut inner = self.lock();
            inner.token = None;
            inner.account = None;
            inner.phase = Phase::Starting;
        }
        self.stop_watching();
        self.changed();
        self.begin_pairing();
    }

    pub fn disconnect(self: &Arc<Self>) {
        self.unpaired();
    }

    fn on_paired(self: &Arc<Self>) {
        self.lock().phase = Phase::Ready;
        self.refresh_account();
        self.start_watching();
        self.wake();
        self.changed();
    }

    fn refresh_account(self: &Arc<Self>) {
        match self.api().account() {
            Ok(account) => {
                {
                    let mut inner = self.lock();
                    inner.account = Some(account);
                    inner.offline = false;
                }
                // The first offer waits for the account; it may have failed offline.
                self.offer_backfill();
            }
            Err(ApiError::Unauthorized) => self.unpaired(),
            Err(error) => {
                log::warn!("account refresh failed: {error}");
                self.lock().offline = true;
            }
        }
        self.changed();
    }

    // --- history import ---------------------------------------------------

    fn offer_backfill(&self) {
        let mut inner = self.lock();
        let Some(folder) = inner.folder.clone() else {
            return;
        };
        if inner.backfill_counts.is_some() {
            return;
        }
        let verified: Option<Vec<String>> = inner
            .account
            .as_ref()
            .map(|account| account.characters.iter().map(|c| c.name.clone()).collect());
        let screenshots = watcher::existing_screenshots(&folder);
        let was_offered = inner.settings.backfill_offered;
        let plan = backfill::offer(&mut inner.settings, &screenshots, verified.as_deref());
        let newly_answered = !was_offered && inner.settings.backfill_offered;
        if let Some(plan) = plan {
            inner.backfill_counts = Some(plan.counts);
            inner.backfill_events = plan.events;
        }
        drop(inner);
        if newly_answered {
            self.save_settings();
        }
    }

    pub fn answer_backfill(self: &Arc<Self>, import: bool) {
        let events = {
            let mut inner = self.lock();
            backfill::answer(&mut inner.settings);
            inner.backfill_counts = None;
            std::mem::take(&mut inner.backfill_events)
        };
        self.save_settings();
        self.changed();
        if !import || events.is_empty() {
            return;
        }
        let me = self.clone();
        thread::spawn(move || me.import_history(events));
    }

    fn import_history(self: &Arc<Self>, events: Vec<(PathBuf, ScreenshotEvent)>) {
        let total = events.len();
        let mut batch = Vec::new();
        for (index, (path, event)) in events.into_iter().enumerate() {
            let name = ocr::read_name(&path, event.event_type, &self.engines);
            batch.push(backfill::queued(event, name));
            if batch.len() >= 25 || index + 1 == total {
                self.enqueue(std::mem::take(&mut batch));
                self.lock().backfill_progress = Some((index + 1, total));
                self.changed();
            }
        }
        self.lock().backfill_progress = None;
        self.changed();
    }

    // --- watching ----------------------------------------------------------

    pub fn start_watching(self: &Arc<Self>) {
        self.stop_watching();
        let folder = self.lock().folder.clone();
        let Some(folder) = folder.filter(|folder| folder.is_dir()) else {
            self.changed();
            return;
        };
        let (tx, rx) = mpsc::channel::<PathBuf>();
        match watcher::watch(&folder, tx.clone()) {
            Ok(handle) => {
                *self.watch_handle.lock().unwrap() = Some(handle);
                *self.screenshots.lock().unwrap() = Some(tx);
                let mut inner = self.lock();
                inner.watching = true;
                inner.watching_since = Some(Instant::now());
            }
            Err(error) => log::error!("cannot watch {}: {error}", folder.display()),
        }
        let me = self.clone();
        thread::spawn(move || {
            for path in rx {
                me.on_screenshot(&path);
            }
        });
        self.changed();
    }

    fn stop_watching(&self) {
        self.watch_handle.lock().unwrap().take();
        self.screenshots.lock().unwrap().take();
        self.lock().watching = false;
    }

    fn on_screenshot(self: &Arc<Self>, path: &std::path::Path) {
        if self.lock().settings.paused {
            return;
        }
        let Some(event) = path
            .file_name()
            .and_then(|name| name.to_str())
            .and_then(filename::parse)
        else {
            return;
        };
        if self.lock().settings.ignored_events.contains(&event.event_type) {
            return;
        }
        let name = ocr::read_name(path, event.event_type, &self.engines);
        log::info!(
            "{} {} {:?}",
            event.character,
            event.event_type.api_name(),
            name
        );
        {
            let mut inner = self.lock();
            inner.last_screenshot_at = Some(event.occurred_at);
            inner.remember(RecentEvent {
                character: event.character.clone(),
                event_type: event.event_type,
                name: name.clone(),
                occurred_at: event.occurred_at,
                status: "queued".into(),
                reason: None,
            });
        }
        self.enqueue(vec![QueuedEvent {
            character_name: event.character,
            event_type: event.event_type,
            occurred_at: event.occurred_at,
            name,
            backfill: false,
        }]);
        self.changed();
    }

    fn enqueue(&self, events: Vec<QueuedEvent>) {
        let len = {
            let mut queue = self.queue.lock().unwrap();
            if let Err(error) = queue.push_all(events) {
                log::error!("could not save the queue: {error:#}");
            }
            queue.len()
        };
        self.lock().queue_len = len;
        self.wake();
    }

    fn wake(&self) {
        let _ = self.wake_sync.lock().unwrap().send(());
    }

    // --- sending -------------------------------------------------------------

    fn sync_loop(self: Arc<Self>, wake: Receiver<()>) {
        let mut attempt = 0u32;
        let mut last_account = Instant::now();
        loop {
            let wait = if attempt == 0 { SYNC_IDLE } else { backoff(attempt - 1) };
            match wake.recv_timeout(wait) {
                Ok(()) | Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => return,
            }
            if self.lock().token.is_none() {
                continue;
            }
            if last_account.elapsed() > ACCOUNT_REFRESH {
                last_account = Instant::now();
                self.refresh_account();
            }
            let api = self.api();
            let result = {
                let mut queue = self.queue.lock().unwrap();
                if queue.is_empty() {
                    continue;
                }
                let result = queue.flush(&api);
                self.lock().queue_len = queue.len();
                result
            };
            match result {
                Ok(report) => {
                    attempt = 0;
                    let mut inner = self.lock();
                    inner.offline = false;
                    for event in &report.accepted {
                        inner.mark(&event.character_name, event.event_type, event.occurred_at, "sent", None);
                    }
                    let accepted = report.accepted.clone();
                    for (event, reason) in &report.rejected {
                        inner.mark(
                            &event.character_name,
                            event.event_type,
                            event.occurred_at,
                            "rejected",
                            Some(reason.clone()),
                        );
                        if reason == "not_verified" && !inner.unverified.contains(&event.character_name) {
                            inner.unverified.push(event.character_name.clone());
                        }
                    }
                    drop(inner);
                    for event in &accepted {
                        self.celebrate(event);
                    }
                }
                Err(SendError::Unauthorized) => {
                    attempt = 0;
                    self.unpaired();
                }
                Err(SendError::Retry) => {
                    attempt = attempt.saturating_add(1);
                    self.lock().offline = true;
                }
            }
            self.changed();
        }
    }

    // --- hunts ---------------------------------------------------------------

    fn offer_hunt(self: &Arc<Self>, text: String, kind: SessionKind) {
        if self.lock().token.is_none() {
            return;
        }
        self.lock().pending_hunt = Some((text, kind));
        let me = self.clone();
        thread::spawn(move || {
            // The popup lists the account's characters and parties. If they
            // failed to load (offline at startup), try again first.
            if me.lock().account.is_none() {
                me.refresh_account();
            }
            let shown = me.clone();
            let _ = me.handle.run_on_main_thread(move || {
                crate::windows::show_hunt_popup(&shown.handle);
            });
            me.changed();
        });
    }

    fn pending(&self, kind: SessionKind) -> Result<String, String> {
        match self.lock().pending_hunt.clone() {
            Some((raw, pending_kind)) if pending_kind == kind => Ok(raw),
            _ => Err("noHunt".into()),
        }
    }

    /// The popup's error code for a failed save (decided in core). A revoked
    /// device goes back to the pairing code.
    fn save_error(self: &Arc<Self>, error: ApiError) -> String {
        let failure = SaveFailure::from_error(&error);
        if failure == SaveFailure::Unpaired {
            self.lock().pending_hunt = None;
            self.unpaired();
        }
        failure.code().into()
    }

    fn saved(outcome: HuntSaveResult) -> &'static str {
        match outcome {
            HuntSaveResult::Saved => "saved",
            HuntSaveResult::Duplicate => "duplicate",
        }
    }

    pub fn save_hunt(
        self: &Arc<Self>,
        party_id: &str,
        hunt_name: Option<&str>,
        preferred: bool,
    ) -> Result<&'static str, String> {
        let raw = self.pending(SessionKind::Party)?;
        let hunt_name = hunt_name.map(str::trim).filter(|name| !name.is_empty());
        let outcome = self
            .api()
            .save_hunt(party_id, hunt_name, &raw)
            .map_err(|error| self.save_error(error))?;
        {
            let mut inner = self.lock();
            inner.pending_hunt = None;
            inner.settings.last_party_id = Some(party_id.to_string());
            inner.settings.preferred_party_hunt_name = preferred_hunt_name(hunt_name, preferred);
        }
        self.save_settings();
        Ok(Self::saved(outcome))
    }

    pub fn save_profit(self: &Arc<Self>, input: &ProfitInput, preferred: bool) -> Result<&'static str, String> {
        let raw = self.pending(SessionKind::Solo)?;
        let outcome = self.api().save_profit(input, &raw).map_err(|error| self.save_error(error))?;
        {
            let mut inner = self.lock();
            inner.pending_hunt = None;
            inner.settings.last_character = Some(input.character_name.clone());
            inner.settings.preferred_solo_hunt_name =
                preferred_hunt_name(input.hunt_name.as_deref(), preferred);
        }
        self.save_settings();
        Ok(Self::saved(outcome))
    }
}

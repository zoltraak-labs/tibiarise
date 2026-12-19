//! The TibiaRise companion API.

use std::time::Duration;

use reqwest::blocking::{Client, Response};
use reqwest::StatusCode;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::queue::{EventSender, EventStatus, QueuedEvent, SendError};

pub const DEFAULT_BASE_URL: &str = "https://tibiarise.app";

#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PairingStart {
    pub device_id: String,
    pub code: String,
    pub claim_secret: String,
    pub expires_at: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ClaimResult {
    Pending,
    Token(String),
    Expired,
    /// Unknown device, wrong secret, revoked, or already claimed.
    Refused,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Character {
    pub name: String,
    pub world: String,
    pub vocation: Option<String>,
    pub level: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Party {
    pub id: String,
    pub name: String,
    pub member_count: i64,
}

/// The account's Riseling, as `/api/companion/me` describes it. Servers
/// without Riselings leave it out, and the app then shows the R mark.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pet {
    pub species: String,
    pub name: Option<String>,
    pub level: i64,
    pub stage: String,
    pub aura: bool,
    pub mood: String,
    /// Key of the idle strip bundled with the app.
    pub sprite: String,
}

/// One hunt the account saved, party session or solo profit, as
/// `GET /api/companion/hunt-sessions` lists it.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Hunt {
    pub id: String,
    /// `party` or `solo`.
    pub kind: String,
    pub name: String,
    /// The party's name, or the character's for a solo hunt.
    #[serde(rename = "where")]
    pub place: String,
    pub hunt_date: String,
    pub saved_at: String,
    pub duration_minutes: Option<i64>,
    pub balance: f64,
    /// The site page that holds it, to open from the app.
    pub path: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Account {
    pub characters: Vec<Character>,
    pub parties: Vec<Party>,
    #[serde(default)]
    pub pet: Option<Pet>,
    #[serde(default)]
    pub features: Features,
}

/// Parts of the app the site turns on. One it does not name is off, so an
/// older site and a failed check both leave it out.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Features {
    pub party_live: bool,
}

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("the device was disconnected")]
    Unauthorized,
    #[error("the server answered {0}")]
    Status(u16),
    /// The site itself said the player is not in that party (or it closed),
    /// not just any 404 such as a route the site does not have yet.
    #[error("not a member of that party")]
    NotInParty,
    /// The site is busy or paused Party Live and said how long to wait
    /// (`Retry-After` on a 429 or 503).
    #[error("the server asked to wait {0:?}")]
    RetryAfter(Duration),
    #[error(transparent)]
    Network(#[from] reqwest::Error),
}

/// Why a save from the hunt popup failed, named the way the popup shows it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SaveFailure {
    /// Not a member of the party, or not a verified character of the account.
    Forbidden,
    /// The server did not accept the text or the numbers.
    Invalid,
    /// Wildcards or boosts were set and the Tibia Coin price is unavailable.
    PriceUnavailable,
    /// The device was revoked on the site: back to the pairing code (PAIR-04).
    Unpaired,
    /// Anything else: try again later.
    Offline,
}

impl SaveFailure {
    pub fn from_error(error: &ApiError) -> Self {
        match error {
            ApiError::Unauthorized => Self::Unpaired,
            ApiError::Status(403) => Self::Forbidden,
            ApiError::Status(400) => Self::Invalid,
            ApiError::Status(503) => Self::PriceUnavailable,
            _ => Self::Offline,
        }
    }

    /// The code the popup turns into a message.
    pub fn code(self) -> &'static str {
        match self {
            Self::Forbidden => "forbidden",
            Self::Invalid => "invalid",
            Self::PriceUnavailable => "priceUnavailable",
            Self::Unpaired => "unauthorized",
            Self::Offline => "offline",
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HuntSaveResult {
    Saved,
    Duplicate,
}

/// What every Party Live answer says about the next request: the pace
/// (`nextMs`) and where to send it (`liveUrl`, null for the site itself).
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveHints {
    #[serde(default)]
    pub next_ms: Option<u64>,
    #[serde(default)]
    pub live_url: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PartyPresence {
    pub members: Vec<crate::live::Member>,
    pub hints: LiveHints,
}

#[derive(Clone)]
pub struct Api {
    base: String,
    /// Where Party Live requests go when the site moved them (`liveUrl`).
    live: Option<String>,
    client: Client,
    token: Option<String>,
}

impl Api {
    pub fn new(base_url: &str, app_version: &str) -> Self {
        let mut headers = reqwest::header::HeaderMap::new();
        if let Ok(value) = reqwest::header::HeaderValue::from_str(app_version) {
            headers.insert("x-companion-version", value);
        }
        let client = Client::builder()
            .timeout(Duration::from_secs(20))
            .user_agent(format!("TibiaRiseCompanion/{app_version}"))
            .default_headers(headers)
            .build()
            .expect("http client");
        Self {
            base: base_url.trim_end_matches('/').to_string(),
            live: None,
            client,
            token: None,
        }
    }

    pub fn with_token(mut self, token: Option<String>) -> Self {
        self.token = token;
        self
    }

    /// Sends Party Live requests to this origin instead of the site. Only
    /// pass one `live::accept_live_url` returned.
    pub fn with_live(mut self, live: Option<String>) -> Self {
        self.live = live.map(|url| url.trim_end_matches('/').to_string());
        self
    }

    pub fn site(&self) -> &str {
        &self.base
    }

    fn url(&self, path: &str) -> String {
        format!("{}{}", self.base, path)
    }

    fn live_url(&self, path: &str) -> String {
        format!("{}{}", self.live.as_deref().unwrap_or(&self.base), path)
    }

    /// Like `check`, but a 429 or 503 with `Retry-After` says how long to wait.
    fn live_check(response: Response) -> Result<Response, ApiError> {
        let status = response.status();
        if status == StatusCode::TOO_MANY_REQUESTS || status == StatusCode::SERVICE_UNAVAILABLE {
            let wait = response
                .headers()
                .get(reqwest::header::RETRY_AFTER)
                .and_then(|value| value.to_str().ok())
                .and_then(|value| value.trim().parse::<u64>().ok());
            if let Some(seconds) = wait {
                return Err(ApiError::RetryAfter(Duration::from_secs(seconds)));
            }
        }
        Self::check(response)
    }

    fn authed(
        &self,
        request: reqwest::blocking::RequestBuilder,
    ) -> reqwest::blocking::RequestBuilder {
        match &self.token {
            Some(token) => request.bearer_auth(token),
            None => request,
        }
    }

    fn check(response: Response) -> Result<Response, ApiError> {
        match response.status() {
            StatusCode::UNAUTHORIZED => Err(ApiError::Unauthorized),
            status if status.is_success() => Ok(response),
            status => Err(ApiError::Status(status.as_u16())),
        }
    }

    pub fn start_pairing(&self) -> Result<PairingStart, ApiError> {
        let response = self
            .client
            .post(self.url("/api/companion/pair/start"))
            .send()?;
        Ok(Self::check(response)?.json()?)
    }

    pub fn claim(&self, device_id: &str, claim_secret: &str) -> Result<ClaimResult, ApiError> {
        let response = self
            .client
            .post(self.url("/api/companion/pair/claim"))
            .json(&json!({ "deviceId": device_id, "claimSecret": claim_secret }))
            .send()?;
        match response.status() {
            StatusCode::ACCEPTED => Ok(ClaimResult::Pending),
            StatusCode::GONE => Ok(ClaimResult::Expired),
            StatusCode::UNAUTHORIZED | StatusCode::CONFLICT | StatusCode::BAD_REQUEST => {
                Ok(ClaimResult::Refused)
            }
            status if status.is_success() => {
                #[derive(Deserialize)]
                struct Body {
                    token: String,
                }
                Ok(ClaimResult::Token(response.json::<Body>()?.token))
            }
            status => Err(ApiError::Status(status.as_u16())),
        }
    }

    pub fn account(&self) -> Result<Account, ApiError> {
        let response = self
            .authed(self.client.get(self.url("/api/companion/me")))
            .send()?;
        Ok(Self::check(response)?.json()?)
    }

    /// The hunts the account saved lately, newest first.
    pub fn hunts(&self) -> Result<Vec<Hunt>, ApiError> {
        #[derive(Deserialize)]
        struct Body {
            hunts: Vec<Hunt>,
        }
        let response = self
            .authed(self.client.get(self.url("/api/companion/hunt-sessions")))
            .send()?;
        Ok(Self::check(response)?.json::<Body>()?.hunts)
    }

    /// The Party Live heartbeat: the character the Tibia window is logged in
    /// as, or None when Tibia is closed or on the login screen.
    pub fn send_presence(&self, character: Option<&str>) -> Result<LiveHints, ApiError> {
        let response = self
            .authed(self.client.post(self.live_url("/api/companion/presence")))
            .json(&json!({ "character": character }))
            .send()?;
        // An answer without hints keeps the current pace and host.
        Ok(Self::live_check(response)?.json().unwrap_or_default())
    }

    /// Who in a party is connected. A party the player is not in answers 404.
    pub fn party_presence(&self, party_id: &str) -> Result<PartyPresence, ApiError> {
        let response = self
            .authed(
                self.client
                    .get(self.live_url(&format!("/api/companion/parties/{party_id}/presence"))),
            )
            .send()?;
        #[derive(Deserialize)]
        struct Body {
            members: Vec<crate::live::Member>,
            #[serde(flatten)]
            hints: LiveHints,
        }
        #[derive(Deserialize)]
        struct Refusal {
            error: String,
        }
        if response.status() == StatusCode::NOT_FOUND {
            // Only the route's own answer means "not in this party"; an HTML
            // 404 page (an older site) is just an error to wait out.
            return Err(match response.json::<Refusal>() {
                Ok(refusal) if refusal.error == "notFound" => ApiError::NotInParty,
                _ => ApiError::Status(404),
            });
        }
        let body = Self::live_check(response)?.json::<Body>()?;
        Ok(PartyPresence {
            members: body.members,
            hints: body.hints,
        })
    }

    /// Saves a Party Hunt Analyser session to a party. `hunt_name` is left out
    /// of the request when there is none, so the site names it by its date.
    pub fn save_hunt(
        &self,
        party_id: &str,
        hunt_name: Option<&str>,
        raw_session: &str,
    ) -> Result<HuntSaveResult, ApiError> {
        let mut body = json!({ "partyId": party_id, "rawSessionData": raw_session });
        if let Some(name) = hunt_name {
            body["huntName"] = json!(name);
        }
        let response = self
            .authed(self.client.post(self.url("/api/companion/hunt-sessions")))
            .json(&body)
            .send()?;
        let response = Self::check(response)?;
        #[derive(Deserialize)]
        struct Body {
            status: String,
        }
        Ok(match response.json::<Body>()?.status.as_str() {
            "duplicate" => HuntSaveResult::Duplicate,
            _ => HuntSaveResult::Saved,
        })
    }
}

/// What the player filled in the popup for a solo session.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProfitInput {
    pub character_name: String,
    pub hunt_name: Option<String>,
    pub prey_wildcards: u32,
    pub boost_tibia_coins: u32,
}

impl Api {
    /// Saves a solo Hunt Analyser session to a character's profit.
    pub fn save_profit(&self, input: &ProfitInput, raw_session: &str) -> Result<HuntSaveResult, ApiError> {
        let response = self
            .authed(self.client.post(self.url("/api/companion/profit-entries")))
            .json(&json!({
                "characterName": input.character_name,
                "rawSessionData": raw_session,
                "huntName": input.hunt_name,
                "preyWildcards": input.prey_wildcards,
                "boostTibiaCoins": input.boost_tibia_coins,
            }))
            .send()?;
        let response = Self::check(response)?;
        #[derive(Deserialize)]
        struct Body {
            status: String,
        }
        Ok(match response.json::<Body>()?.status.as_str() {
            "duplicate" => HuntSaveResult::Duplicate,
            _ => HuntSaveResult::Saved,
        })
    }
}

impl EventSender for Api {
    fn send(&self, batch: &[QueuedEvent]) -> Result<Vec<EventStatus>, SendError> {
        #[derive(Deserialize)]
        struct Body {
            results: Vec<EventStatus>,
        }
        let response = self
            .authed(self.client.post(self.url("/api/companion/events")))
            .json(&json!({ "events": batch }))
            .send()
            .map_err(|_| SendError::Retry)?;
        match response.status() {
            StatusCode::UNAUTHORIZED => Err(SendError::Unauthorized),
            status if status.is_success() => {
                let body: Body = response.json().map_err(|_| SendError::Retry)?;
                if body.results.len() == batch.len() {
                    Ok(body.results)
                } else {
                    Err(SendError::Retry)
                }
            }
            // A malformed batch will never succeed; answer for every item so
            // it leaves the queue instead of blocking it forever.
            StatusCode::BAD_REQUEST => Ok(batch
                .iter()
                .map(|_| EventStatus::Rejected {
                    reason: "invalid".into(),
                })
                .collect()),
            _ => Err(SendError::Retry),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn statuses_parse_from_the_server_shape() {
        let body = r#"[{"status":"accepted"},{"status":"duplicate"},{"status":"rejected","reason":"not_verified"}]"#;
        let statuses: Vec<EventStatus> = serde_json::from_str(body).unwrap();
        assert_eq!(
            statuses,
            vec![
                EventStatus::Accepted,
                EventStatus::Duplicate,
                EventStatus::Rejected {
                    reason: "not_verified".into()
                }
            ]
        );
    }

    #[test]
    fn the_account_parses_from_the_me_route() {
        let body = r#"{"characters":[{"name":"Gui","world":"Descubra","vocation":"Master Sorcerer","level":1368}],"parties":[{"id":"p1","name":"G.O.L.D","memberCount":4}]}"#;
        let account: Account = serde_json::from_str(body).unwrap();
        assert_eq!(account.characters[0].name, "Gui");
        assert_eq!(account.parties[0].member_count, 4);
    }

    #[test]
    fn the_hunt_list_parses() {
        let body = r#"{"id":"h1","kind":"party","name":"Soul War","where":"Os Bravos","huntDate":"2026-10-28T20:00:00.000Z","savedAt":"2026-10-28T22:00:00.000Z","durationMinutes":102,"balance":2316190,"path":"/dashboard/party/p1"}"#;
        let hunt: Hunt = serde_json::from_str(body).unwrap();
        assert_eq!(hunt.place, "Os Bravos");
        assert_eq!(hunt.duration_minutes, Some(102));
        let solo = body.replace("102", "null");
        assert_eq!(serde_json::from_str::<Hunt>(&solo).unwrap().duration_minutes, None);
    }

    #[test]
    fn an_older_server_without_a_pet_still_parses() {
        let body = r#"{"characters":[],"parties":[]}"#;
        let account: Account = serde_json::from_str(body).unwrap();
        assert_eq!(account.pet, None);
        assert!(!account.features.party_live);
    }

    #[test]
    fn party_live_is_on_only_when_the_site_says_so() {
        let on = r#"{"characters":[],"parties":[],"features":{"partyLive":true,"later":true}}"#;
        let account: Account = serde_json::from_str(on).unwrap();
        assert!(account.features.party_live);
        let silent = r#"{"characters":[],"parties":[],"features":{}}"#;
        let account: Account = serde_json::from_str(silent).unwrap();
        assert!(!account.features.party_live);
    }

    #[test]
    fn the_pet_parses_from_the_me_route() {
        let body = r#"{"pet":{"species":"brie","name":null,"level":14,"stage":"young","aura":false,"mood":"radiante","sprite":"idle_brie_1"},"characters":[],"parties":[]}"#;
        let account: Account = serde_json::from_str(body).unwrap();
        let pet = account.pet.unwrap();
        assert_eq!(pet.species, "brie");
        assert_eq!(pet.name, None);
        assert_eq!(pet.level, 14);
        assert_eq!(pet.sprite, "idle_brie_1");
    }

    #[test]
    fn trailing_slashes_in_the_base_url_are_ignored() {
        let api = Api::new("https://tibiarise.app/", "0.1.0");
        assert_eq!(api.url("/api/x"), "https://tibiarise.app/api/x");
    }

    /// Answers one request with `status` and `body`, like the real server
    /// would, and hands back the request it got, so tests can check what the
    /// app sends and not only how it reads the answer.
    fn capturing_server(status: u16, body: &'static str) -> (String, std::sync::mpsc::Receiver<String>) {
        capturing_server_with(status, "", body)
    }

    /// `headers` are extra response header lines, each ending in `\r\n`.
    fn capturing_server_with(
        status: u16,
        headers: &'static str,
        body: &'static str,
    ) -> (String, std::sync::mpsc::Receiver<String>) {
        use std::io::{Read, Write};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let (tx, rx) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            if let Ok((mut stream, _)) = listener.accept() {
                let mut request = Vec::new();
                let mut chunk = [0u8; 4096];
                while let Ok(read) = stream.read(&mut chunk) {
                    if read == 0 {
                        break;
                    }
                    request.extend_from_slice(&chunk[..read]);
                    let text = String::from_utf8_lossy(&request).to_string();
                    if let Some(end) = text.find("\r\n\r\n") {
                        let length = text[..end]
                            .lines()
                            .find_map(|line| {
                                let (name, value) = line.split_once(':')?;
                                name.eq_ignore_ascii_case("content-length")
                                    .then(|| value.trim().parse::<usize>().ok())?
                            })
                            .unwrap_or(0);
                        if request.len() >= end + 4 + length {
                            break;
                        }
                    }
                }
                let _ = tx.send(String::from_utf8_lossy(&request).to_string());
                let response = format!(
                    "HTTP/1.1 {status} Test\r\ncontent-type: application/json\r\n{headers}content-length: {}\r\nconnection: close\r\n\r\n{body}",
                    body.len()
                );
                let _ = stream.write_all(response.as_bytes());
            }
        });
        (base, rx)
    }

    fn server(status: u16, body: &'static str) -> String {
        capturing_server(status, body).0
    }

    fn api(status: u16, body: &'static str) -> Api {
        Api::new(&server(status, body), "0.1.0").with_token(Some("token".into()))
    }

    /// The request line, the headers (lowercased) and the JSON body sent.
    fn sent(rx: std::sync::mpsc::Receiver<String>) -> (String, String, serde_json::Value) {
        let request = rx.recv_timeout(Duration::from_secs(5)).unwrap();
        let (head, body) = request.split_once("\r\n\r\n").unwrap();
        let line = head.lines().next().unwrap().to_string();
        let json = if body.is_empty() {
            serde_json::Value::Null
        } else {
            serde_json::from_str(body).unwrap()
        };
        (line, head.to_lowercase(), json)
    }

    fn one_event() -> Vec<QueuedEvent> {
        vec![QueuedEvent {
            character_name: "Gui".into(),
            event_type: crate::filename::EventType::LevelUp,
            occurred_at: chrono::Utc::now(),
            name: None,
            backfill: false,
        }]
    }

    #[test]
    fn a_claim_answer_maps_to_what_pairing_does_next() {
        assert_eq!(api(202, "{}").claim("d", "s").unwrap(), ClaimResult::Pending);
        assert_eq!(api(410, "{}").claim("d", "s").unwrap(), ClaimResult::Expired);
        assert_eq!(api(409, "{}").claim("d", "s").unwrap(), ClaimResult::Refused);
        assert_eq!(api(401, "{}").claim("d", "s").unwrap(), ClaimResult::Refused);
        assert_eq!(
            api(200, r#"{"token":"device-token"}"#).claim("d", "s").unwrap(),
            ClaimResult::Token("device-token".into())
        );
        assert!(matches!(api(500, "{}").claim("d", "s"), Err(ApiError::Status(500))));
    }

    #[test]
    fn party_live_answers_carry_the_pace_and_the_host() {
        assert_eq!(
            api(200, r#"{"ok":true,"nextMs":30000,"liveUrl":"https://live.tibiarise.com"}"#)
                .send_presence(Some("Eldra"))
                .unwrap(),
            LiveHints {
                next_ms: Some(30_000),
                live_url: Some("https://live.tibiarise.com".into()),
            }
        );
        // An older site answers without hints: keep the current pace.
        assert_eq!(api(200, "{}").send_presence(None).unwrap(), LiveHints::default());
        let party = api(200, r#"{"members":[],"nextMs":10000,"liveUrl":null}"#)
            .party_presence("p1")
            .unwrap();
        assert_eq!(party.hints.next_ms, Some(10_000));
        assert_eq!(party.hints.live_url, None);
    }

    #[test]
    fn party_live_goes_to_the_live_host_and_everything_else_stays_on_the_site() {
        let (live, rx) = capturing_server(200, "{}");
        let api = Api::new("http://127.0.0.1:9", "0.1.0")
            .with_token(Some("token".into()))
            .with_live(Some(format!("{live}/")));
        api.send_presence(Some("Eldra")).unwrap();
        let (line, head, body) = sent(rx);
        assert_eq!(line, "POST /api/companion/presence HTTP/1.1");
        assert!(head.contains("authorization: bearer token"));
        assert_eq!(body, serde_json::json!({ "character": "Eldra" }));
        assert_eq!(api.site(), "http://127.0.0.1:9");
    }

    #[test]
    fn a_busy_or_paused_site_says_how_long_to_wait() {
        let paused = |status| {
            let (base, _rx) = capturing_server_with(status, "retry-after: 600\r\n", r#"{"error":"paused"}"#);
            Api::new(&base, "0.1.0").with_token(Some("token".into()))
        };
        assert!(matches!(
            paused(503).send_presence(None),
            Err(ApiError::RetryAfter(wait)) if wait == Duration::from_secs(600)
        ));
        assert!(matches!(
            paused(429).party_presence("p1"),
            Err(ApiError::RetryAfter(wait)) if wait == Duration::from_secs(600)
        ));
        // Without the header it is a plain error, backed off as usual.
        assert!(matches!(api(503, "{}").send_presence(None), Err(ApiError::Status(503))));
    }

    #[test]
    fn only_the_routes_own_404_means_not_in_the_party() {
        assert!(matches!(
            api(404, r#"{"error":"notFound"}"#).party_presence("p1"),
            Err(ApiError::NotInParty)
        ));
        // A site without the route answers its HTML 404 page.
        assert!(matches!(
            api(404, "<html>not found</html>").party_presence("p1"),
            Err(ApiError::Status(404))
        ));
    }

    #[test]
    fn a_revoked_device_is_told_apart_from_other_errors() {
        assert!(matches!(api(401, "{}").account(), Err(ApiError::Unauthorized)));
        assert!(matches!(api(503, "{}").account(), Err(ApiError::Status(503))));
        assert!(matches!(
            api(401, "{}").save_hunt("p1", None, "Session data"),
            Err(ApiError::Unauthorized)
        ));
        assert!(matches!(
            api(403, "{}").save_hunt("p1", None, "Session data"),
            Err(ApiError::Status(403))
        ));
    }

    #[test]
    fn event_answers_decide_between_unpairing_retrying_and_dropping() {
        let batch = one_event();
        assert_eq!(api(401, "{}").send(&batch), Err(SendError::Unauthorized));
        assert_eq!(api(503, "{}").send(&batch), Err(SendError::Retry));
        assert_eq!(api(429, "{}").send(&batch), Err(SendError::Retry));
        assert_eq!(
            api(400, "{}").send(&batch).unwrap(),
            vec![EventStatus::Rejected { reason: "invalid".into() }]
        );
        assert_eq!(
            api(200, r#"{"results":[{"status":"accepted"}]}"#).send(&batch).unwrap(),
            vec![EventStatus::Accepted]
        );
        // A reply that doesn't answer for every event is retried, not trusted.
        assert_eq!(api(200, r#"{"results":[]}"#).send(&batch), Err(SendError::Retry));
    }

    #[test]
    fn a_hunt_already_saved_answers_duplicate() {
        assert_eq!(
            api(200, r#"{"status":"duplicate"}"#).save_hunt("p1", None, "x").unwrap(),
            HuntSaveResult::Duplicate
        );
        assert_eq!(
            api(201, r#"{"status":"accepted","id":"h1"}"#).save_hunt("p1", None, "x").unwrap(),
            HuntSaveResult::Saved
        );
    }

    #[test]
    fn a_solo_profit_save_maps_every_answer() {
        let input = ProfitInput {
            character_name: "Local Knight".into(),
            hunt_name: None,
            prey_wildcards: 0,
            boost_tibia_coins: 0,
        };
        assert_eq!(
            api(201, r#"{"status":"accepted","id":"pe1"}"#).save_profit(&input, "x").unwrap(),
            HuntSaveResult::Saved
        );
        assert_eq!(
            api(200, r#"{"status":"duplicate"}"#).save_profit(&input, "x").unwrap(),
            HuntSaveResult::Duplicate
        );
        assert!(matches!(api(401, "{}").save_profit(&input, "x"), Err(ApiError::Unauthorized)));
        assert!(matches!(api(403, "{}").save_profit(&input, "x"), Err(ApiError::Status(403))));
        assert!(matches!(api(400, "{}").save_profit(&input, "x"), Err(ApiError::Status(400))));
        assert!(matches!(api(503, "{}").save_profit(&input, "x"), Err(ApiError::Status(503))));
    }

    #[test]
    fn a_solo_profit_save_sends_what_the_route_reads() {
        let (base, rx) = capturing_server(201, r#"{"status":"accepted","id":"pe1"}"#);
        let input = ProfitInput {
            character_name: "Local Knight".into(),
            hunt_name: None,
            prey_wildcards: 2,
            boost_tibia_coins: 100,
        };
        Api::new(&base, "0.1.0")
            .with_token(Some("device-token".into()))
            .save_profit(&input, "Session data: solo")
            .unwrap();
        let (line, head, body) = sent(rx);
        assert!(line.starts_with("POST /api/companion/profit-entries "));
        assert!(head.contains("authorization: bearer device-token"));
        assert!(head.contains("x-companion-version: 0.1.0"));
        assert_eq!(
            body,
            serde_json::json!({
                "characterName": "Local Knight",
                "rawSessionData": "Session data: solo",
                "huntName": null,
                "preyWildcards": 2,
                "boostTibiaCoins": 100,
            })
        );
    }

    #[test]
    fn a_party_hunt_save_sends_what_the_route_reads() {
        let (base, rx) = capturing_server(201, r#"{"status":"accepted","id":"h1"}"#);
        Api::new(&base, "0.1.0")
            .with_token(Some("device-token".into()))
            .save_hunt("p1", None, "Session data: party")
            .unwrap();
        let (line, head, body) = sent(rx);
        assert!(line.starts_with("POST /api/companion/hunt-sessions "));
        assert!(head.contains("authorization: bearer device-token"));
        assert_eq!(
            body,
            serde_json::json!({ "partyId": "p1", "rawSessionData": "Session data: party" })
        );
    }

    #[test]
    fn a_named_party_hunt_sends_its_name() {
        let (base, rx) = capturing_server(201, r#"{"status":"accepted","id":"h1"}"#);
        Api::new(&base, "0.1.0")
            .with_token(Some("device-token".into()))
            .save_hunt("p1", Some("Thais Demons"), "Session data: party")
            .unwrap();
        let (_, _, body) = sent(rx);
        assert_eq!(
            body,
            serde_json::json!({
                "partyId": "p1",
                "rawSessionData": "Session data: party",
                "huntName": "Thais Demons",
            })
        );
    }

    #[test]
    fn events_and_claims_send_what_the_routes_read() {
        let (base, rx) = capturing_server(200, r#"{"results":[{"status":"accepted"}]}"#);
        let batch = one_event();
        Api::new(&base, "0.1.0")
            .with_token(Some("device-token".into()))
            .send(&batch)
            .unwrap();
        let (line, head, body) = sent(rx);
        assert!(line.starts_with("POST /api/companion/events "));
        assert!(head.contains("authorization: bearer device-token"));
        let event = &body["events"][0];
        assert_eq!(event["characterName"], "Gui");
        assert_eq!(event["type"], "LEVEL_UP");
        assert!(event["occurredAt"].as_str().is_some_and(|time| time.ends_with('Z')));

        let (base, rx) = capturing_server(202, "{}");
        Api::new(&base, "0.1.0").claim("device-1", "secret-1").unwrap();
        let (line, head, body) = sent(rx);
        assert!(line.starts_with("POST /api/companion/pair/claim "));
        assert!(!head.contains("authorization:"));
        assert_eq!(body, serde_json::json!({ "deviceId": "device-1", "claimSecret": "secret-1" }));
    }

    #[test]
    fn each_failed_save_maps_to_the_message_the_popup_shows() {
        let cases = [
            (ApiError::Status(403), SaveFailure::Forbidden, "forbidden"),
            (ApiError::Status(400), SaveFailure::Invalid, "invalid"),
            (ApiError::Status(503), SaveFailure::PriceUnavailable, "priceUnavailable"),
            (ApiError::Unauthorized, SaveFailure::Unpaired, "unauthorized"),
            (ApiError::Status(500), SaveFailure::Offline, "offline"),
            (ApiError::Status(429), SaveFailure::Offline, "offline"),
        ];
        for (error, failure, code) in cases {
            assert_eq!(SaveFailure::from_error(&error), failure, "{error}");
            assert_eq!(failure.code(), code);
        }
    }
}

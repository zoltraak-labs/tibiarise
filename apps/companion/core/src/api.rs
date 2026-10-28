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

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Account {
    pub characters: Vec<Character>,
    pub parties: Vec<Party>,
}

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("the device was disconnected")]
    Unauthorized,
    #[error("the server answered {0}")]
    Status(u16),
    #[error(transparent)]
    Network(#[from] reqwest::Error),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HuntSaveResult {
    Saved,
    Duplicate,
}

#[derive(Clone)]
pub struct Api {
    base: String,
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
            client,
            token: None,
        }
    }

    pub fn with_token(mut self, token: Option<String>) -> Self {
        self.token = token;
        self
    }

    fn url(&self, path: &str) -> String {
        format!("{}{}", self.base, path)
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

    pub fn save_hunt(&self, party_id: &str, raw_session: &str) -> Result<HuntSaveResult, ApiError> {
        let response = self
            .authed(self.client.post(self.url("/api/companion/hunt-sessions")))
            .json(&json!({ "partyId": party_id, "rawSessionData": raw_session }))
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
    fn trailing_slashes_in_the_base_url_are_ignored() {
        let api = Api::new("https://tibiarise.app/", "0.1.0");
        assert_eq!(api.url("/api/x"), "https://tibiarise.app/api/x");
    }

    /// Answers one request with `status` and `body`, like the real server
    /// would, and gives the base URL to point the client at.
    fn server(status: u16, body: &'static str) -> String {
        use std::io::{Read, Write};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        std::thread::spawn(move || {
            if let Ok((mut stream, _)) = listener.accept() {
                let mut request = [0u8; 16 * 1024];
                let _ = stream.read(&mut request);
                let response = format!(
                    "HTTP/1.1 {status} Test\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
                    body.len()
                );
                let _ = stream.write_all(response.as_bytes());
            }
        });
        base
    }

    fn api(status: u16, body: &'static str) -> Api {
        Api::new(&server(status, body), "0.1.0").with_token(Some("token".into()))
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
    fn a_revoked_device_is_told_apart_from_other_errors() {
        assert!(matches!(api(401, "{}").account(), Err(ApiError::Unauthorized)));
        assert!(matches!(api(503, "{}").account(), Err(ApiError::Status(503))));
        assert!(matches!(
            api(401, "{}").save_hunt("p1", "Session data"),
            Err(ApiError::Unauthorized)
        ));
        assert!(matches!(
            api(403, "{}").save_hunt("p1", "Session data"),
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
            api(200, r#"{"status":"duplicate"}"#).save_hunt("p1", "x").unwrap(),
            HuntSaveResult::Duplicate
        );
        assert_eq!(
            api(201, r#"{"status":"accepted","id":"h1"}"#).save_hunt("p1", "x").unwrap(),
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
}

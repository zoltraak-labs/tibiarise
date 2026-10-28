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
}

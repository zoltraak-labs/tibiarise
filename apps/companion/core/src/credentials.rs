//! The device token lives in the OS credential store (Windows Credential
//! Manager), never in a plain file.

use anyhow::Result;
use keyring::Entry;

use crate::pairing::TokenStore;

const SERVICE: &str = "app.tibiarise.companion";
const ACCOUNT: &str = "device-token";

pub struct Credentials {
    service: String,
}

impl Default for Credentials {
    fn default() -> Self {
        Self {
            service: SERVICE.into(),
        }
    }
}

impl Credentials {
    /// A separate entry, so a dev build pointed at another server keeps its own token.
    pub fn for_server(base_url: &str) -> Self {
        if base_url.trim_end_matches('/') == crate::api::DEFAULT_BASE_URL {
            Self::default()
        } else {
            Self {
                service: format!("{SERVICE}:{}", base_url.trim_end_matches('/')),
            }
        }
    }

    fn entry(&self) -> keyring::Result<Entry> {
        Entry::new(&self.service, ACCOUNT)
    }

    pub fn load(&self) -> Option<String> {
        self.entry().ok()?.get_password().ok()
    }

    pub fn clear(&self) {
        if let Ok(entry) = self.entry() {
            let _ = entry.delete_credential();
        }
    }
}

impl TokenStore for Credentials {
    fn save(&self, token: &str) -> Result<()> {
        self.entry()?.set_password(token)?;
        Ok(())
    }
}

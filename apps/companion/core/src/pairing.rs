//! Linking the app to a TibiaRise account with a short code.

use crate::api::{Api, ApiError, ClaimResult, PairingStart};

/// What the pairing screen shows.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PairingState {
    /// Waiting for the user to type `code` on the site.
    Waiting(PairingStart),
    /// Linked; the token is stored.
    Paired,
}

pub trait PairingApi {
    fn start(&self) -> Result<PairingStart, ApiError>;
    fn claim(&self, start: &PairingStart) -> Result<ClaimResult, ApiError>;
}

impl PairingApi for Api {
    fn start(&self) -> Result<PairingStart, ApiError> {
        self.start_pairing()
    }

    fn claim(&self, start: &PairingStart) -> Result<ClaimResult, ApiError> {
        Api::claim(self, &start.device_id, &start.claim_secret)
    }
}

pub trait TokenStore {
    fn save(&self, token: &str) -> anyhow::Result<()>;
}

/// One polling step. A pending code keeps waiting; an expired or refused one
/// is replaced by a fresh code; a token is stored and ends pairing.
pub fn step(
    state: &PairingState,
    api: &dyn PairingApi,
    tokens: &dyn TokenStore,
) -> Result<PairingState, ApiError> {
    let PairingState::Waiting(start) = state else {
        return Ok(state.clone());
    };
    match api.claim(start)? {
        ClaimResult::Pending => Ok(state.clone()),
        ClaimResult::Token(token) => {
            if tokens.save(&token).is_err() {
                log::error!("could not store the device token");
                return Ok(PairingState::Waiting(api.start()?));
            }
            Ok(PairingState::Paired)
        }
        ClaimResult::Expired | ClaimResult::Refused => Ok(PairingState::Waiting(api.start()?)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    fn start(code: &str) -> PairingStart {
        PairingStart {
            device_id: format!("device-{code}"),
            code: code.into(),
            claim_secret: "secret".into(),
            expires_at: "2026-10-28T22:10:00Z".into(),
        }
    }

    struct FakeApi {
        claim: RefCell<Vec<ClaimResult>>,
        next_code: &'static str,
    }

    impl PairingApi for FakeApi {
        fn start(&self) -> Result<PairingStart, ApiError> {
            Ok(start(self.next_code))
        }
        fn claim(&self, _: &PairingStart) -> Result<ClaimResult, ApiError> {
            Ok(self.claim.borrow_mut().remove(0))
        }
    }

    #[derive(Default)]
    struct Tokens(RefCell<Option<String>>);

    impl TokenStore for Tokens {
        fn save(&self, token: &str) -> anyhow::Result<()> {
            *self.0.borrow_mut() = Some(token.into());
            Ok(())
        }
    }

    fn api(results: Vec<ClaimResult>) -> FakeApi {
        FakeApi {
            claim: RefCell::new(results),
            next_code: "NEW1-CODE",
        }
    }

    #[test]
    fn a_pending_code_keeps_waiting() {
        let state = PairingState::Waiting(start("K7QM-4XPA"));
        let next = step(&state, &api(vec![ClaimResult::Pending]), &Tokens::default()).unwrap();
        assert_eq!(next, state);
    }

    #[test]
    fn a_confirmed_code_stores_the_token_and_pairs() {
        let tokens = Tokens::default();
        let next = step(
            &PairingState::Waiting(start("K7QM-4XPA")),
            &api(vec![ClaimResult::Token("tok".into())]),
            &tokens,
        )
        .unwrap();
        assert_eq!(next, PairingState::Paired);
        assert_eq!(tokens.0.borrow().as_deref(), Some("tok"));
    }

    #[test]
    fn an_expired_or_refused_code_is_replaced() {
        for result in [ClaimResult::Expired, ClaimResult::Refused] {
            let tokens = Tokens::default();
            let next = step(
                &PairingState::Waiting(start("K7QM-4XPA")),
                &api(vec![result]),
                &tokens,
            )
            .unwrap();
            assert_eq!(next, PairingState::Waiting(start("NEW1-CODE")));
            assert!(tokens.0.borrow().is_none());
        }
    }

    #[test]
    fn a_paired_app_does_nothing() {
        let next = step(&PairingState::Paired, &api(vec![]), &Tokens::default()).unwrap();
        assert_eq!(next, PairingState::Paired);
    }
}

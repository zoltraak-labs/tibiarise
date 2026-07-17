# Loot Split Character Aggregation Specification

## Problem

A Party Hunt Analyzer log can contain more characters than people when one player switches characters during the hunt. The public Loot Split must optionally combine those characters before calculating the equal share so the split is divided by people rather than characters.

## Acceptance Criteria

- **LSCA-01** — WHEN character aggregation is disabled, THEN the Loot Split SHALL preserve the current calculation and count every enabled character as a separate participant.
- **LSCA-02** — WHEN one character is mapped to another, THEN the system SHALL sum its loot, supplies, balance, damage, and healing into the destination before calculating transfers.
- **LSCA-03** — WHEN a mapped destination already appears in the session, THEN the source and destination SHALL count as one participant and receive one fair share together.
- **LSCA-04** — WHEN a six-character session contains two source-to-destination mappings, THEN the resulting split SHALL contain four participants.
- **LSCA-05** — WHEN the user opens Advanced Configuration and enables character aggregation, THEN every parsed character SHALL receive a labeled destination selector whose default keeps that character separate.
- **LSCA-06** — WHEN a character is a mapping destination, THEN the interface SHALL keep it as a group root and SHALL NOT offer mapping chains or self-mapping as selectable states.
- **LSCA-07** — WHEN a different valid session log is applied, THEN the system SHALL clear the previous session's mappings, removals, and extra expenses.
- **LSCA-08** — WHEN aggregation is configured, THEN the result SHALL display a summary of each applied source-to-destination mapping.

## Assumptions

- Aggregation is optional, disabled by default, and stored only in client state for the current session.
- Multiple source characters may map to the same destination and all their values are accumulated.
- Removing an aggregated destination from the split removes the entire grouped participant.
- Extra expenses are applied to the resulting grouped participant after aggregation.
- Mapping is configured inline in an Advanced Configuration accordion; no dialog opens automatically after paste.
- Remaining implicit-requirement dimensions are N/A: this is a synchronous client-side calculation with no authentication, persistence, external dependency, retry, concurrency, or data-lifecycle behavior.

## Out of Scope

- Persisting mappings between page loads or sessions.
- Automatically guessing which characters belong to the same person.
- Changing Party Tracker mapping validation or persistence behavior.


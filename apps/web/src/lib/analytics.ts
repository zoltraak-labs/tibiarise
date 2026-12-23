"use client";

import { getCookie } from "cookies-next/client";
import posthog from "posthog-js";
import {
  ANALYTICS_CONSENT_COOKIE,
  hasAnalyticsConsent,
} from "@/lib/analytics-consent";

/**
 * Every product event tibiarise sends, with its properties. Names are
 * object_action in snake_case. Properties never hold an email, a character
 * name or an overlay token.
 */
export type AnalyticsEvents = {
  // Activation funnel
  character_searched: { source: "home" | "palette" | "not_found" };
  character_not_found: Record<string, never>;
  login_completed: { method: LoginMethod };
  /** Only on the sign-in that created the account; login_completed still fires too. */
  signup_completed: { method: LoginMethod; locale: string };
  /** `had_egg` splits the login → verification funnel by whether the account picked a pet first. */
  character_verified: { had_egg: boolean };
  party_created: Record<string, never>;
  /** The guide was finished: a character is verified and the person closed it. */
  onboarding_completed: Record<string, never>;
  /** The guide was closed before a character was verified. */
  onboarding_skipped: Record<string, never>;

  // Riselings
  pet_egg_chosen: {
    species: string;
    place: "welcome" | "dashboard" | "home" | "pet_page";
    before_verification: boolean;
    named: boolean;
  };
  pet_hatched: { species: string };
  pet_meal_seen: { sparks: number; level: number };
  pet_evolved: { species: string; stage: string };
  pet_hidden: { hidden: boolean };
  pet_settings_changed: { setting: string };

  // Streamers landing
  streamers_cta_clicked: {
    location: "hero" | "modes" | "final";
    target: "studio" | "companion";
  };
  streamers_demo_changed: { control: "surface" | "color"; value: string };

  // Stream studio
  studio_tab_changed: { tab: string };
  overlay_created: OverlaySnapshot;
  overlay_saved: OverlaySnapshot;
  overlay_link_copied: { overlay_count: number };
  overlay_test_alert_fired: {
    type: string;
    companion_paired: boolean;
    saved: boolean;
  };
  overlay_link_regenerated: Record<string, never>;
  overlay_chat_snippet_copied: { bot: string; command: string };
  overlay_deleted: { overlay_count: number };
  stream_kit_asset_used: { asset: string; action: "copy" | "download" };

  // Tools
  /**
   * Once per page load, when the tool produced something: a parsed hunt log,
   * a finished analysis, a submitted comparison or a changed simulator input.
   */
  tool_used: { tool: ToolName };
  tool_rated: { tool: string; rating: number };
  boss_room_created: { mechanics_count: number };
  boss_room_joined: { via: "code" | "invite_link" };

  // Companion
  companion_download_clicked: { location: "hero" | "final" };
  companion_paired: Record<string, never>;

  // Retrospectibia
  retrospectibia_cta_clicked: { location: "home" };
  retrospectibia_requested: {
    status: "ready" | "empty" | "not_found";
    cards: number;
  };
  retrospectibia_completed: { cards: number; persona: string };
  retrospectibia_closed: { card: string; position: number; cards: number };

  // Social
  /** `target_verified` splits follows of owned profiles from tracked-only ones. */
  character_followed: { source: FollowSource; target_verified: boolean };
  character_unfollowed: { source: FollowSource };
  follow_as_switched: Record<string, never>;
  social_settings_saved: {
    links_count: number;
    show_other_characters: boolean;
    show_following: boolean;
    show_followers: boolean;
    follow_as_changed: boolean;
  };
  social_feed_filtered: { filter: "all" | "level" | "record" | "achievement" };

  // Sharing
  share_action: {
    surface: ShareSurface;
    action: "download" | "share" | "copy_link" | "copy_embed";
    /** Only for `share`, sent once the share sheet closes: a cancel is not a share. */
    outcome?: "shared" | "copied" | "failed";
  };

  // Support and partners
  support_link_clicked: { target: "kofi" | "discord" | "letter" };
  partnership_impression: { campaign_id: string; placement: string };
  partnership_click: { campaign_id: string; placement: string };
};

export type ToolName =
  | "charm_finder"
  | "loot_split"
  | "compare_characters"
  | "xp_simulator";

export type ShareSurface =
  | "rise_card"
  | "og_card"
  | "character_profile"
  | "recap"
  | "compare"
  | "retrospectibia";

export type FollowSource =
  | "profile"
  | "followers_list"
  | "following_list"
  | "other_characters"
  | "suggestions";

export type LoginMethod = "google" | "discord" | "email";

export type OverlaySnapshot = {
  blocks_on: string[];
  block_positions: Record<string, string>;
  block_sizes: Record<string, string>;
  bar_variant: string;
  style: string;
  opacity: number;
  color_type: "preset" | "custom";
  color: string;
  alerts_enabled: boolean;
  alert_types_count: number;
  companion_paired: boolean;
  overlay_count: number;
};

/** Sends only after PostHog loaded and the visitor accepted analytics cookies. */
function ready() {
  return (
    Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY) &&
    posthog.__loaded &&
    hasAnalyticsConsent(getCookie(ANALYTICS_CONSENT_COOKIE))
  );
}

export function track<E extends keyof AnalyticsEvents>(
  event: E,
  ...[properties]: AnalyticsEvents[E] extends Record<string, never>
    ? []
    : [AnalyticsEvents[E]]
) {
  if (!ready()) return;
  posthog.capture(event, properties);
}

const toolsSeen = new Set<ToolName>();

/** A tool counts once per page load, however often the visitor tweaks inputs. */
export function trackToolUsedOnce(tool: ToolName) {
  if (toolsSeen.has(tool)) return;
  toolsSeen.add(tool);
  track("tool_used", { tool });
}

/** Ties this browser to the signed-in person and updates their properties. */
export function identify(id: string, traits: Record<string, unknown> | null) {
  if (!ready()) return;
  posthog.identify(id, traits ?? undefined);
}

/** Properties added to every event from here on. */
export function registerContext(context: Record<string, unknown>) {
  if (!ready()) return;
  posthog.register(context);
}

/** On sign out: the next visitor on this browser is anonymous again. */
export function resetAnalytics() {
  if (!ready()) return;
  posthog.reset();
}

const LOGIN_METHOD_KEY = "tibiarise-login-method";

/**
 * Login leaves the site (Google, Discord) or reloads it (email code), so the
 * method is kept for the page where the session shows up.
 */
export function rememberLoginMethod(method: LoginMethod) {
  try {
    sessionStorage.setItem(LOGIN_METHOD_KEY, method);
  } catch {
    // Private mode: the login still works, it just is not tracked.
  }
}

export function takeLoginMethod(): LoginMethod | null {
  try {
    const value = sessionStorage.getItem(LOGIN_METHOD_KEY);
    sessionStorage.removeItem(LOGIN_METHOD_KEY);
    return value === "google" || value === "discord" || value === "email"
      ? value
      : null;
  } catch {
    return null;
  }
}

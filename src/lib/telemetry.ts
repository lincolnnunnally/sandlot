// LPL telemetry — the ecosystem's shared first-party analytics client.
//
// Canonical source. Two consumers, both generated from this file:
//   1. the growth-telemetry factory module (new generated apps)
//   2. scripts/retrofit-telemetry.mjs (the 21 apps that already exist)
// A smoke test asserts both copies match this file byte for byte, so there is
// exactly one place to fix a bug.
//
// Zero dependencies, SSR-safe, and framework-agnostic on purpose: the ecosystem
// runs Next 15/16, Vite, and CRA, and all three must report the same funnel.
//
// Privacy: anon_id is a random id in this site's own localStorage. It is never
// shared across domains, and no email, name, or free text is ever auto-collected.
// Pass an opaque user id to identify() — never an email address.

const ENDPOINT = 'https://uqhqulrqcygsmmzdzemx.supabase.co/functions/v1/ecosystem-telemetry';

const ANON_KEY = 'lpl_anon';
const SESSION_KEY = 'lpl_sess';
const SESSION_TS_KEY = 'lpl_sess_ts';
const UTM_KEY = 'lpl_utm';
const ATTRIBUTION_KEY = 'lpl_attr';
const AD_CONSENT_KEY = 'lpl_ad_consent';

// Click references an ad platform appends to the landing address. The value is opaque and belongs to the
// platform; it is kept on this device only, never put in an analytics event, and handed to the app's own
// server at sign-up so a conversion can be reported for the click (OpenAI: oppref, kept 30 days).
const CLICK_ID_KEYS = ['oppref'] as const;
const ATTRIBUTION_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const CLICK_ID_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const SESSION_IDLE_MS = 30 * 60 * 1000; // a new session after 30 min of inactivity
const FLUSH_INTERVAL_MS = 5000;
const FLUSH_AT_COUNT = 10;

export type TelemetryEvent = {
  name: string;
  anon_id?: string | null;
  session_id?: string | null;
  user_id?: string | null;
  path?: string | null;
  referrer?: string | null;
  utm?: Record<string, string>;
  props?: Record<string, unknown>;
};

type Config = {
  app: string;
  endpoint: string;
  debug: boolean;
  respectDoNotTrack: boolean;
  maskAfter: RegExp | null;
};

let config: Config | null = null;
let queue: TelemetryEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let currentUserId: string | null = null;
let disabled = false;

const isBrowser = () => typeof window !== 'undefined' && typeof document !== 'undefined';

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

type StoreKind = 'localStorage' | 'sessionStorage';

/**
 * Storage can throw in private mode or when cookies are blocked, and in some browsers merely reading
 * `window.localStorage` throws a SecurityError. Resolve the store inside a try so that can't escape.
 */
function storage(kind: StoreKind): Storage | undefined {
  try {
    return window[kind];
  } catch {
    return undefined;
  }
}

/**
 * Every value is also kept in memory for the life of the page. When the browser blocks storage, the
 * visitor, the visit and its campaign still stay the same from one event to the next, so a guide view
 * and the sign-up after it are not counted as two strangers.
 */
const memory = new Map<string, string>();

/** Storage can throw in private mode or when cookies are blocked. Never let that break the app. */
function safeGet(kind: StoreKind, key: string): string | null {
  try {
    const value = storage(kind)?.getItem(key);
    if (value != null) return value;
  } catch {
    /* fall back to memory */
  }
  return memory.get(`${kind}:${key}`) ?? null;
}

function safeSet(kind: StoreKind, key: string, value: string): void {
  memory.set(`${kind}:${key}`, value);
  try {
    storage(kind)?.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function safeRemove(kind: StoreKind, key: string): void {
  memory.delete(`${kind}:${key}`);
  try {
    storage(kind)?.removeItem(key);
  } catch {
    /* ignore */
  }
}

function anonId(): string {
  const existing = safeGet('localStorage', ANON_KEY);
  if (existing) return existing;
  const id = uuid();
  safeSet('localStorage', ANON_KEY, id);
  return id;
}

function sessionId(): string {
  const now = Date.now();
  const lastSeen = Number(safeGet('sessionStorage', SESSION_TS_KEY) ?? 0);
  let id = safeGet('sessionStorage', SESSION_KEY);

  if (!id || !lastSeen || now - lastSeen > SESSION_IDLE_MS) {
    id = uuid();
    safeSet('sessionStorage', SESSION_KEY, id);
    // A new visit starts with no campaign: the old one's tags must not follow it.
    safeRemove('sessionStorage', UTM_KEY);
  }
  safeSet('sessionStorage', SESSION_TS_KEY, String(now));
  return id;
}

export type Touch = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  /** The page the visitor arrived on (secrets masked) and the site they came from (origin only). */
  landing_path?: string;
  referrer?: string;
  at: string;
};

export type Attribution = {
  /** The first tagged arrival in the last 90 days, and the most recent one. */
  first?: Touch;
  last?: Touch;
  /** Ad click references by name, each with the time it arrived. */
  click_ids?: Record<string, { value: string; at: string }>;
  ad_consent?: 'granted' | 'declined' | 'unset';
  anon_id?: string;
};

function readAttribution(): Attribution {
  const raw = safeGet('localStorage', ATTRIBUTION_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Attribution;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function fresh(at: string | undefined, maxAge: number): boolean {
  const t = at ? Date.parse(at) : NaN;
  return Number.isFinite(t) && Date.now() - t <= maxAge;
}

/** The tagged arrivals already recorded on this page load, each with the visitor's answer at the time. */
const recorded = new Set<string>();

/**
 * Remember how this visitor arrived, across visits. The session's UTM tags (lpl_utm) are forgotten after
 * 30 idle minutes, which loses the campaign for anyone who reads today and signs up next week. This keeps
 * the first and the latest tagged arrival for 90 days and an ad click reference for 30, on this device.
 *
 * Every event calls this, so an address is recorded once: using the page is not a new arrival, and must not
 * restart those 30 days. After a "no" to ad measurement a click reference is neither kept nor written again.
 */
function rememberArrival(): void {
  const declined = adConsent() === 'declined';
  if (declined) forgetClicks();
  const params = new URLSearchParams(window.location.search);
  const touch: Touch = { at: new Date().toISOString() };
  let tagged = false;
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const) {
    const value = params.get(key);
    if (value) {
      touch[key] = value.slice(0, 120);
      tagged = true;
    }
  }
  const clicks: Record<string, { value: string; at: string }> = {};
  for (const key of CLICK_ID_KEYS) {
    const value = params.get(key);
    if (value && !declined) clicks[key] = { value: value.slice(0, 512), at: touch.at };
  }
  const clicked = Object.keys(clicks).length > 0;
  if (!tagged && !clicked) return;
  // A "yes" given on the landing page itself still counts, so the answer is part of what was recorded.
  const arrival = JSON.stringify([declined, { ...touch, at: undefined }, Object.values(clicks).map((click) => click.value)]);
  if (recorded.has(arrival)) return;
  recorded.add(arrival);

  touch.landing_path = safePath(window.location.pathname);
  const ref = referrerOrigin();
  if (ref) touch.referrer = ref;

  const stored = readAttribution();
  // The same reference again (a reload, a restored tab) is the same click: it keeps the time it arrived.
  for (const [key, click] of Object.entries(clicks)) {
    const before = stored.click_ids?.[key];
    if (before?.value === click.value && Number.isFinite(Date.parse(before.at))) clicks[key] = before;
  }
  const next: Attribution = {
    first: stored.first && fresh(stored.first.at, ATTRIBUTION_MAX_AGE_MS) ? stored.first : touch,
    last: touch,
  };
  if (!declined) next.click_ids = { ...(stored.click_ids ?? {}), ...clicks };
  safeSet('localStorage', ATTRIBUTION_KEY, JSON.stringify(next));
}

/** A browser's Global Privacy Control or Do Not Track signal is a "no" nobody has to click. */
function browserOptedOut(): boolean {
  const gpc = (window.navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
  return gpc === true || doNotTrackEnabled();
}

/** Whether this visitor has allowed ad measurement. 'unset' means nobody has asked yet. */
export function adConsent(): 'granted' | 'declined' | 'unset' {
  if (!isBrowser()) return 'unset';
  if (browserOptedOut()) return 'declined';
  const value = safeGet('localStorage', AD_CONSENT_KEY);
  return value === 'granted' || value === 'declined' ? value : 'unset';
}

/** Remove any ad click reference kept on this device. The campaign tags stay. */
function forgetClicks(): void {
  const stored = readAttribution();
  if (!stored.click_ids) return;
  delete stored.click_ids;
  recorded.clear(); // a later "yes" on this page may keep its reference again
  safeSet('localStorage', ATTRIBUTION_KEY, JSON.stringify(stored));
}

/** Record the visitor's answer. A "no" also forgets any ad click reference already kept. */
export function setAdConsent(granted: boolean): void {
  if (!isBrowser()) return;
  safeSet('localStorage', AD_CONSENT_KEY, granted ? 'granted' : 'declined');
  if (!granted) forgetClicks();
}

/**
 * How this visitor arrived, for the app's own server to keep with a new account or a payment. Send it in
 * the sign-up request body. It never holds an email, a name or anything typed into the app. Click
 * references are left out once they are older than the ad platform keeps them, or after a "no".
 */
export function getAttribution(): Attribution {
  if (!isBrowser()) return {};
  try {
    rememberArrival();
    const stored = readAttribution();
    const consent = adConsent();
    const out: Attribution = { ad_consent: consent, anon_id: anonId() };
    if (stored.first && fresh(stored.first.at, ATTRIBUTION_MAX_AGE_MS)) out.first = stored.first;
    if (stored.last && fresh(stored.last.at, ATTRIBUTION_MAX_AGE_MS)) out.last = stored.last;
    if (consent !== 'declined' && stored.click_ids) {
      const live: Record<string, { value: string; at: string }> = {};
      for (const [key, entry] of Object.entries(stored.click_ids)) {
        if (entry && fresh(entry.at, CLICK_ID_MAX_AGE_MS)) live[key] = entry;
      }
      if (Object.keys(live).length) out.click_ids = live;
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * UTM params belong to the whole session, not just the landing page — otherwise
 * a signup on page 3 looks like it came from nowhere. Tags in the current address win
 * over stored ones, so the last tagged link a visitor followed (a guide's sign-up button
 * after a social post) is the one the rest of the visit is credited to.
 */
function sessionUtm(): Record<string, string> {
  const params = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref']) {
    const value = params.get(key);
    if (value) utm[key] = value.slice(0, 120);
  }
  // An ad click is noted by the name of its reference only ("oppref"), never the value: the value can
  // point at one person's account with the ad platform, and analytics has no use for it.
  const clicked = CLICK_ID_KEYS.filter((key) => params.get(key));
  if (clicked.length) utm.click_id = clicked.join(',');
  if (Object.keys(utm).some((key) => key.startsWith('utm_') || key === 'click_id')) {
    safeSet('sessionStorage', UTM_KEY, JSON.stringify(utm));
    return utm;
  }

  let stored: Record<string, string> = {};
  const raw = safeGet('sessionStorage', UTM_KEY);
  if (raw) {
    try {
      stored = JSON.parse(raw) as Record<string, string>;
    } catch {
      /* ignore a damaged value */
    }
  }
  // A bare ref= is often a site's own link (a report id, a referral code), not a new campaign:
  // add it to the visit's tags instead of wiping the guide or post that brought the visitor.
  if (utm.ref) {
    const merged = { ...stored, ref: utm.ref };
    safeSet('sessionStorage', UTM_KEY, JSON.stringify(merged));
    return merged;
  }
  return stored;
}

/**
 * Addresses that carry a secret in the path (an invite, a password reset, an unsubscribe or
 * confirm link, a church claim, a family pass, an order, a ticket) are recorded with the secret
 * replaced, so a usable token never reaches analytics. Any UUID in the path is replaced too:
 * it is almost always a record id, and some (order links) are the only key to a private page.
 */
const SECRET_WORDS = [
  'invite', 'invites', 'invitation', 'confirm', 'unsubscribe', 'reset', 'reset-password', 'verify',
  'accept', 'magic', 'magic-link', 'token', 'claim', 'family-pass', 'order', 'orders', 'ticket',
  'tickets', 'tax-exempt',
];
const UUID_SEGMENT = /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi;

function wordsAfter(words: string[]): RegExp | null {
  const clean = words.map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z0-9-]+$/.test(w));
  return clean.length ? new RegExp(`(\\/(?:${clean.join('|')})\\/)[^/]+`, 'gi') : null;
}

const SECRET_AFTER = wordsAfter(SECRET_WORDS) as RegExp;

function safePath(pathname: string): string {
  let path = pathname.replace(SECRET_AFTER, '$1:token');
  if (config?.maskAfter) path = path.replace(config.maskAfter, '$1:token');
  return path.replace(UUID_SEGMENT, '/:id');
}

/** Only the referring site is kept: a full referrer address can carry a token in its path or query. */
function referrerOrigin(): string | null {
  if (!document.referrer) return null;
  try {
    return new URL(document.referrer).origin;
  } catch {
    return null;
  }
}

function doNotTrackEnabled(): boolean {
  const nav = window.navigator as Navigator & { msDoNotTrack?: string };
  const dnt = nav.doNotTrack ?? (window as unknown as { doNotTrack?: string }).doNotTrack ?? nav.msDoNotTrack;
  return dnt === '1' || dnt === 'yes';
}

function send(events: TelemetryEvent[]): void {
  if (!config || events.length === 0) return;
  const payload = JSON.stringify({ app: config.app, events });

  // sendBeacon survives the page unload that usually kills the last event of a visit.
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
      if (navigator.sendBeacon(config.endpoint, blob)) return;
    } catch {
      /* fall through to fetch */
    }
  }

  void fetch(config.endpoint, {
    method: 'POST',
    body: payload,
    headers: { 'content-type': 'application/json' },
    keepalive: true,
    // Telemetry must never take the app down with it.
  }).catch(() => undefined);
}

function flush(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (queue.length === 0) return;
  const batch = queue;
  queue = [];
  send(batch);
}

function scheduleFlush(): void {
  if (timer) return;
  timer = setTimeout(flush, FLUSH_INTERVAL_MS);
}

/**
 * Start reporting. Safe to call more than once (later calls are ignored), which
 * matters because React strict mode mounts effects twice in development.
 */
export function initTelemetry(options: {
  app: string;
  endpoint?: string;
  debug?: boolean;
  respectDoNotTrack?: boolean;
  /** More path words whose next segment is a secret in this app (Kid Safe's share links: ['s']). */
  maskAfter?: string[];
}): void {
  if (!isBrowser() || config) return;

  config = {
    app: options.app,
    endpoint: options.endpoint ?? ENDPOINT,
    debug: options.debug ?? false,
    respectDoNotTrack: options.respectDoNotTrack ?? true,
    maskAfter: wordsAfter(options.maskAfter ?? []),
  };

  if (config.respectDoNotTrack && doNotTrackEnabled()) {
    disabled = true;
    forgetClicks();
    if (config.debug) console.info('[lpl-telemetry] disabled by Do Not Track');
    return;
  }

  const onHide = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', flush);
}

/** Record an event. Names must be lower_snake_case; the ingest drops anything else. */
export function track(name: string, props: Record<string, unknown> = {}): void {
  if (!isBrowser() || disabled || !config) return;

  // Callers fire this from success handlers (a sign-up, a payment); a tracking
  // failure must never stop the product step that called it.
  try {
    rememberArrival();
    const event: TelemetryEvent = {
      name,
      anon_id: anonId(),
      session_id: sessionId(),
      user_id: currentUserId,
      path: safePath(window.location.pathname),
      referrer: referrerOrigin(),
      utm: sessionUtm(),
      props,
    };

    if (config.debug) console.info('[lpl-telemetry]', name, props);

    queue.push(event);
    if (queue.length >= FLUSH_AT_COUNT) flush();
    else scheduleFlush();
  } catch {
    /* drop the event */
  }
}

/** Attach an opaque user id to subsequent events. Never pass an email address. */
export function identify(userId: string | null): void {
  currentUserId = userId;
}

export function trackPageView(props: Record<string, unknown> = {}): void {
  track('page_view', props);
}

// ---- canonical funnel helpers -----------------------------------------------
// page_view -> signup_started -> signup_completed -> activated -> payment_completed
// Use these rather than raw track() so every app reports the same five steps.

export const funnel = {
  signupStarted: (props?: Record<string, unknown>) => track('signup_started', props ?? {}),
  signupCompleted: (props?: Record<string, unknown>) => track('signup_completed', props ?? {}),
  /** The app's first real core action — see lpl_app_registry.activation_event. */
  activated: (props?: Record<string, unknown>) => track('activated', props ?? {}),
  paymentCompleted: (props?: Record<string, unknown>) => track('payment_completed', props ?? {}),
};

export function flushTelemetry(): void {
  flush();
}

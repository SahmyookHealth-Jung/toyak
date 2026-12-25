import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { HEALTH_TAG_LABELS } from '@/lib/types';
import type {
  AbGroup,
  DemoUserContext,
  EventName,
  HealthTag,
  QaBugFlags,
  QaWarning,
  TrackedEventRecord,
} from '@/lib/types';

// 단일 이벤트 트래커 (docs/TAXONOMY.md 기준)
//
// - 이벤트 1건 → ① window.dataLayer(GTM) ② Amplitude ③ Supabase event_logs ④ 로컬 실시간 로그
// - 외부 키가 없거나 전송에 실패해도 예외를 던지지 않고, 해당 targets 값만 false로 남는다.
// - getter들은 값이 바뀌기 전까지 같은 참조를 반환하므로 useSyncExternalStore에 그대로 쓸 수 있다.
//   서버에서는 상수만 반환한다(cacheComponents 프리렌더 중 시간·난수 접근 금지).
//   반환된 배열/객체는 읽기 전용으로 다루고, 정렬이 필요하면 복사해서 사용한다.

const isBrowser = typeof window !== 'undefined';

// ---------------------------------------------------------------------------
// LocalStorage 저장소 (CRM 엔진과 공용)
// ---------------------------------------------------------------------------

export interface PersistentStore<T> {
  get(): T;
  /** 다른 탭이 먼저 쓴 값을 반영한 뒤 갱신하고 구독자에게 알린다. */
  update(updater: (current: T) => T, options?: { silent?: boolean }): T;
  subscribe(listener: () => void): () => void;
}

/**
 * LocalStorage에 저장되는 작은 상태 저장소.
 * 저장소를 쓸 수 없는 환경(시크릿 모드·용량 초과)에서는 메모리로만 동작하고,
 * 다른 탭의 변경은 storage 이벤트로 받아온다(스토어 탭 ↔ /admin 탭 동시 시연).
 */
export function createPersistentStore<T>(options: {
  key: string;
  /** 서버 렌더링과 초기 상태에 쓰는 고정 값 */
  fallback: T;
  /** 저장된 값을 검증·보정한다. null이면 initialize()를 사용한다. */
  parse: (raw: unknown) => T | null;
  /** 브라우저에서 저장된 값이 없을 때의 초깃값. 기본은 fallback */
  initialize?: () => T;
}): PersistentStore<T> {
  const { key, fallback, parse, initialize } = options;
  const listeners = new Set<() => void>();
  let value = fallback;
  let hydrated = false;
  let lastWriteSucceeded = true;

  const read = (): T | null => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? null : parse(JSON.parse(raw));
    } catch {
      return null;
    }
  };

  const write = (next: T) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      lastWriteSucceeded = true;
    } catch {
      lastWriteSucceeded = false;
    }
  };

  let notifyQueued = false;
  // 같은 틱의 변경은 한 번으로 묶어 알린다. React 렌더링 도중(setState updater 등)에
  // trackEvent가 호출되더라도 리스너의 setState가 렌더링 안에서 실행되지 않게 한다.
  const notify = () => {
    if (notifyQueued) return;
    notifyQueued = true;
    queueMicrotask(() => {
      notifyQueued = false;
      for (const listener of [...listeners]) {
        try {
          listener();
        } catch (error) {
          console.error('[ToYak] 구독 리스너 실행 중 오류', error);
        }
      }
    });
  };

  const hydrate = () => {
    if (hydrated || !isBrowser) return;
    hydrated = true;
    const stored = read();
    if (stored !== null) {
      value = stored;
    } else if (initialize) {
      value = initialize();
      write(value);
    }
    window.addEventListener('storage', (event) => {
      if (event.key !== key && event.key !== null) return;
      // 다른 탭에서 저장소를 비운 경우 식별자는 유지하고, 로그류는 비운다.
      const incoming = read();
      if (incoming === null && initialize) return;
      value = incoming ?? fallback;
      notify();
    });
  };

  return {
    get() {
      hydrate();
      return value;
    },
    update(updater, { silent = false } = {}) {
      if (!isBrowser) return fallback;
      hydrate();
      const current = lastWriteSucceeded ? (read() ?? value) : value;
      const next = updater(current);
      value = next;
      if (next !== current) write(next);
      if (!silent) notify();
      return next;
    },
    subscribe(listener) {
      hydrate();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function createId(prefix: string): string {
  // crypto.randomUUID는 HTTPS/localhost에서만 제공되므로 LAN IP 접속도 되는 getRandomValues를 쓴다.
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `${prefix}_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// 유저 컨텍스트 (userId / sessionId / abGroup / healthTags / utmSource)
// ---------------------------------------------------------------------------

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // GA4 기본 세션 만료 시간과 동일

interface StoredContext {
  user: DemoUserContext;
  lastActiveAt: number;
}

const SERVER_CONTEXT: StoredContext = {
  user: {
    userId: 'usr_demo_001',
    sessionId: 'ses_demo_001',
    abGroup: assignAbGroup('usr_demo_001'),
    healthTags: [],
    utmSource: 'direct',
  },
  lastActiveAt: 0,
};

/** userId 해시(FNV-1a + avalanche) 기반 50:50 배정. 같은 userId는 항상 같은 그룹이다. */
export function assignAbGroup(userId: string): AbGroup {
  let hash = 0x811c9dc5;
  for (let i = 0; i < userId.length; i += 1) {
    hash = Math.imul(hash ^ userId.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  hash ^= hash >>> 16;
  return (hash >>> 0) % 2 === 0 ? 'A' : 'B';
}

/** 알 수 없는 값과 중복을 걸러 유효한 건강 태그만 남긴다. */
export function toHealthTags(value: unknown): HealthTag[] {
  if (!Array.isArray(value)) return [];
  const valid = value.filter(
    (tag): tag is HealthTag => typeof tag === 'string' && Object.hasOwn(HEALTH_TAG_LABELS, tag),
  );
  return [...new Set(valid)];
}

function readUtmSource(): string | null {
  const value = new URLSearchParams(window.location.search).get('utm_source')?.trim();
  return value ? value.slice(0, 100) : null;
}

const contextStore = createPersistentStore<StoredContext>({
  key: 'toyak_user_context',
  fallback: SERVER_CONTEXT,
  parse: (raw) => {
    if (!isPlainObject(raw) || !isPlainObject(raw.user)) return null;
    const { userId, sessionId, healthTags, utmSource } = raw.user;
    if (typeof userId !== 'string' || !userId || typeof sessionId !== 'string' || !sessionId) return null;
    return {
      user: {
        userId,
        sessionId,
        abGroup: assignAbGroup(userId),
        healthTags: toHealthTags(healthTags),
        utmSource: typeof utmSource === 'string' && utmSource ? utmSource : 'direct',
      },
      lastActiveAt: typeof raw.lastActiveAt === 'number' ? raw.lastActiveAt : 0,
    };
  },
  initialize: () => {
    const userId = createId('usr');
    return {
      user: {
        userId,
        sessionId: createId('ses'),
        abGroup: assignAbGroup(userId),
        healthTags: [],
        utmSource: readUtmSource() ?? 'direct',
      },
      lastActiveAt: Date.now(),
    };
  },
});

/** 활동 시각을 갱신하고, 30분 이상 비활성이었으면 새 세션을 발급한다. */
function touchContext(): void {
  contextStore.update(
    ({ user, lastActiveAt }) => {
      const now = Date.now();
      const sessionId = now - lastActiveAt > SESSION_TIMEOUT_MS ? createId('ses') : user.sessionId;
      const utmSource = readUtmSource() ?? user.utmSource;
      const changed = sessionId !== user.sessionId || utmSource !== user.utmSource;
      return { user: changed ? { ...user, sessionId, utmSource } : user, lastActiveAt: now };
    },
    { silent: true },
  );
}

let cachedUser = SERVER_CONTEXT.user;

export function getDemoUserContext(): DemoUserContext {
  // 내용이 같으면 같은 참조를 돌려준다. 활동 시각만 바뀌었는데 참조가 달라지면
  // 이 값을 의존성으로 쓰는 effect가 이벤트를 무한히 다시 발화할 수 있다.
  const { user } = contextStore.get();
  if (JSON.stringify(user) !== JSON.stringify(cachedUser)) cachedUser = user;
  return cachedUser;
}

export function updateUserHealthTags(tags: HealthTag[]): DemoUserContext {
  contextStore.update((current) => ({
    ...current,
    user: { ...current.user, healthTags: toHealthTags(tags) },
  }));
  return getDemoUserContext();
}

// ---------------------------------------------------------------------------
// QA 의도적 버그 토글
// ---------------------------------------------------------------------------

export const DEFAULT_QA_BUG_FLAGS: QaBugFlags = {
  duplicatePurchase: false,
  stringPrice: false,
  missingParam: false,
};

const flagStore = createPersistentStore<QaBugFlags>({
  key: 'toyak_qa_bug_flags',
  fallback: DEFAULT_QA_BUG_FLAGS,
  parse: (raw) =>
    isPlainObject(raw)
      ? {
          duplicatePurchase: raw.duplicatePurchase === true,
          stringPrice: raw.stringPrice === true,
          missingParam: raw.missingParam === true,
        }
      : null,
});

export function getQaBugFlags(): QaBugFlags {
  return flagStore.get();
}

export function setQaBugFlags(flags: Partial<QaBugFlags>): QaBugFlags {
  return flagStore.update((current) => ({ ...current, ...flags }));
}

/** 켜진 버그 토글에 따라 페이로드를 일부러 망가뜨린다(원본은 변경하지 않음). */
function applyQaBugs(
  eventName: EventName,
  properties: Record<string, unknown>,
  flags: QaBugFlags,
): Record<string, unknown> {
  const next = { ...properties };
  if (flags.stringPrice && (eventName === 'add_to_cart' || eventName === 'purchase')) {
    if (typeof next.value === 'number') next.value = `${next.value}원`;
  }
  if (flags.missingParam && eventName === 'add_to_cart') {
    delete next.purchase_type;
    delete next.currency;
  }
  return next;
}

// ---------------------------------------------------------------------------
// QA Validator — 토글 상태와 무관하게, 실제로 전송되는 페이로드만 보고 판정한다.
// ---------------------------------------------------------------------------

type FieldRule = 'string' | 'number' | 'boolean' | 'string[]' | readonly string[];

interface EventSchema {
  required: Record<string, FieldRule>;
  optional?: Record<string, FieldRule>;
}

const PURCHASE_TYPES = ['one_time', 'subscription'] as const;
const CURRENCIES = ['KRW'] as const;
const AB_GROUPS = ['A', 'B'] as const;

export const EVENT_SCHEMAS: Record<EventName, EventSchema> = {
  quiz_started: { required: { entry_point: 'string' } },
  quiz_step_completed: { required: { step_number: 'number', selected_values: 'string[]' } },
  quiz_completed: { required: { health_tags: 'string[]', recommended_count: 'number' } },
  view_item: {
    required: { item_id: 'string', item_name: 'string', category: 'string', price: 'number' },
  },
  select_purchase_type: {
    required: { item_id: 'string', purchase_type: PURCHASE_TYPES },
    optional: { cycle_days: 'number' },
  },
  add_to_cart: {
    required: {
      item_id: 'string',
      item_name: 'string',
      purchase_type: PURCHASE_TYPES,
      quantity: 'number',
      value: 'number',
      currency: CURRENCIES,
    },
  },
  begin_checkout: {
    required: {
      cart_value: 'number',
      item_count: 'number',
      has_subscription: 'boolean',
      currency: CURRENCIES,
    },
  },
  apply_coupon: { required: { coupon_code: 'string', discount_amount: 'number' } },
  purchase: {
    required: {
      transaction_id: 'string',
      value: 'number',
      discount_amount: 'number',
      is_subscription: 'boolean',
      item_count: 'number',
      currency: CURRENCIES,
    },
  },
  subscription_cycle_changed: {
    required: { subscription_id: 'string', before_days: 'number', after_days: 'number' },
  },
  cancel_intent_clicked: {
    required: { subscription_id: 'string', sub_months: 'number', ltv_amount: 'number' },
  },
  cancel_reason_selected: {
    required: { subscription_id: 'string', reason: ['price', 'leftover', 'effect', 'other'] },
  },
  retention_offer_accepted: {
    required: {
      subscription_id: 'string',
      offer_type: ['pause_1m', 'discount_20'],
      saved_mrr: 'number',
    },
  },
  subscription_canceled: {
    required: {
      subscription_id: 'string',
      reason: 'string',
      lost_mrr: 'number',
      ltv_amount: 'number',
    },
  },
  crm_message_triggered: {
    required: { campaign_id: 'string', ab_group: AB_GROUPS, channel: ['in_app', 'webhook'] },
  },
  crm_message_clicked: {
    required: { campaign_id: 'string', ab_group: AB_GROUPS, cta_action: 'string' },
  },
};

const MONEY_FIELDS = new Set([
  'value',
  'price',
  'cart_value',
  'discount_amount',
  'ltv_amount',
  'saved_mrr',
  'lost_mrr',
]);

function matchesRule(value: unknown, rule: FieldRule): boolean {
  switch (rule) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'string[]':
      return Array.isArray(value) && value.every((item) => typeof item === 'string');
    default:
      return typeof value === 'string' && rule.includes(value);
  }
}

function validateField(field: string, value: unknown, rule: FieldRule): QaWarning | null {
  if (matchesRule(value, rule)) return null;
  if (MONEY_FIELDS.has(field) && typeof value === 'string') {
    return {
      code: 'string_price',
      field,
      message: `${field}이(가) number가 아닌 문자열 "${value}"로 전송되어 매출 합산에서 누락됩니다.`,
    };
  }
  const expected = typeof rule === 'string' ? rule : rule.map((item) => `"${item}"`).join(' | ');
  return {
    code: 'missing_param',
    field,
    message: `필수 파라미터 ${field}의 값이 스키마와 다릅니다. (기대: ${expected}, 실제: ${JSON.stringify(value) ?? typeof value})`,
  };
}

/**
 * 이벤트 페이로드를 택소노미와 대조해 위반 목록을 반환한다.
 * previousEvents를 넘기면 같은 transaction_id의 purchase 중복도 탐지한다.
 */
export function validateEvent(
  eventName: EventName,
  properties: Record<string, unknown>,
  previousEvents: readonly TrackedEventRecord[] = [],
): QaWarning[] {
  const warnings: QaWarning[] = [];
  const { required, optional = {} } = EVENT_SCHEMAS[eventName];

  for (const [field, rule] of Object.entries(required)) {
    const value = properties[field];
    if (value === undefined || value === null || value === '') {
      warnings.push({
        code: 'missing_param',
        field,
        message: `필수 파라미터 ${field}이(가) 누락되었습니다.`,
      });
      continue;
    }
    const warning = validateField(field, value, rule);
    if (warning) warnings.push(warning);
  }

  for (const [field, rule] of Object.entries(optional)) {
    const value = properties[field];
    if (value === undefined || value === null) continue;
    const warning = validateField(field, value, rule);
    if (warning) warnings.push(warning);
  }

  const transactionId = properties.transaction_id;
  if (
    eventName === 'purchase' &&
    transactionId &&
    previousEvents.some(
      (event) => event.eventName === 'purchase' && event.properties.transaction_id === transactionId,
    )
  ) {
    warnings.push({
      code: 'duplicate_purchase',
      field: 'transaction_id',
      message: `거래 ${String(transactionId)}의 purchase가 중복 발화되어 매출이 과다 집계됩니다.`,
    });
  }

  return warnings;
}

// ---------------------------------------------------------------------------
// 실시간 이벤트 로그 (최신순)
// ---------------------------------------------------------------------------

const MAX_LOCAL_EVENTS = 200;
const NO_EVENTS: TrackedEventRecord[] = [];

const eventStore = createPersistentStore<TrackedEventRecord[]>({
  key: 'toyak_event_logs',
  fallback: NO_EVENTS,
  parse: (raw) =>
    Array.isArray(raw)
      ? raw.filter(
          (item): item is TrackedEventRecord =>
            isPlainObject(item) &&
            typeof item.id === 'string' &&
            typeof item.eventName === 'string' &&
            isPlainObject(item.properties) &&
            Array.isArray(item.qaWarnings) &&
            isPlainObject(item.targets),
        )
      : null,
});

/** 최근 이벤트 200건. 최신 이벤트가 0번이다. */
export function getTrackedEvents(): TrackedEventRecord[] {
  return eventStore.get();
}

export function clearTrackedEvents(): void {
  eventStore.update(() => NO_EVENTS);
}

/** 이벤트 로그·QA 토글·유저 컨텍스트 중 하나라도 바뀌면 호출된다. */
export function subscribeEventUpdates(listener: () => void): () => void {
  const unsubscribers = [eventStore, flagStore, contextStore].map((store) => store.subscribe(listener));
  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}

function markDelivered(id: string, target: keyof TrackedEventRecord['targets']): void {
  eventStore.update((events) =>
    events.map((event) =>
      event.id === id ? { ...event, targets: { ...event.targets, [target]: true } } : event,
    ),
  );
}

// ---------------------------------------------------------------------------
// 전송 대상 ① GTM dataLayer
// ---------------------------------------------------------------------------

type DataLayerWindow = Window & { dataLayer?: unknown[] };

let previousDataLayerKeys: string[] = [];

function pushToDataLayer(eventName: EventName, payload: Record<string, unknown>): boolean {
  try {
    const target = window as DataLayerWindow;
    target.dataLayer = target.dataLayer ?? [];
    // GTM은 이전 push의 값을 기억한다. 직전 이벤트에만 있던 키를 비우지 않으면
    // 누락된 파라미터(currency 등)가 이전 값으로 채워져 QA 버그가 가려진다.
    const stale = Object.fromEntries(
      previousDataLayerKeys.filter((key) => !(key in payload)).map((key) => [key, undefined]),
    );
    // _clear: 배열(health_tags 등)을 이전 값과 병합하지 않고 통째로 교체하게 하는 GTM 옵션
    target.dataLayer.push({ ...stale, ...payload, event: eventName, _clear: true });
    previousDataLayerKeys = Object.keys(payload);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 전송 대상 ② Amplitude
// ---------------------------------------------------------------------------

type AmplitudeSdk = typeof import('@amplitude/analytics-browser');

const amplitudeApiKey = process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY?.trim();
let amplitudeLoader: Promise<AmplitudeSdk | null> | null = null;

function loadAmplitude(): Promise<AmplitudeSdk | null> {
  if (!amplitudeApiKey) return Promise.resolve(null);
  amplitudeLoader ??= import('@amplitude/analytics-browser')
    .then((sdk) => {
      // 택소노미 16종만 수집하도록 자동 수집은 끈다.
      sdk.init(amplitudeApiKey, getDemoUserContext().userId, { autocapture: false });
      return sdk;
    })
    .catch(() => {
      amplitudeLoader = null; // 일시적 로드 실패면 다음 이벤트에서 재시도
      return null;
    });
  return amplitudeLoader;
}

async function sendToAmplitude(record: TrackedEventRecord, payload: Record<string, unknown>): Promise<void> {
  try {
    const sdk = await loadAmplitude();
    if (!sdk) return;
    const result = await sdk.track(record.eventName, payload, {
      insert_id: record.id,
      time: Date.parse(record.timestamp),
    }).promise;
    if (result.code >= 200 && result.code < 300) markDelivered(record.id, 'amplitude');
  } catch {
    // 광고 차단·네트워크 오류: targets.amplitude는 false로 남는다.
  }
}

// ---------------------------------------------------------------------------
// 전송 대상 ③ Supabase event_logs
// ---------------------------------------------------------------------------

async function sendToSupabase(record: TrackedEventRecord): Promise<void> {
  try {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client.from('event_logs').insert({
      event_name: record.eventName,
      user_id: record.userId,
      session_id: record.sessionId,
      ab_group: record.abGroup,
      page_path: record.pagePath,
      properties: record.properties,
      qa_warnings: record.qaWarnings,
      created_at: record.timestamp,
    });
    if (!error) markDelivered(record.id, 'supabase');
  } catch {
    // 잘못된 URL·네트워크 오류: targets.supabase는 false로 남는다.
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** 앱 최초 마운트 시 1회 호출. 유입 정보(utm_source)와 세션을 확정하고 Amplitude를 미리 불러온다. */
export function initAnalytics(): void {
  if (!isBrowser) return;
  const target = window as DataLayerWindow;
  target.dataLayer = target.dataLayer ?? [];
  touchContext();
  void loadAmplitude();
}

/** /admin의 연동 상태 표시용. 키 설정 여부이며, 실제 전송 결과는 각 이벤트의 targets에서 확인한다. */
export function getIntegrationStatus(): { gtm: boolean; amplitude: boolean; supabase: boolean } {
  return {
    gtm: Boolean(process.env.NEXT_PUBLIC_GTM_ID?.trim()),
    amplitude: Boolean(amplitudeApiKey),
    supabase: isSupabaseConfigured,
  };
}

/**
 * 이벤트를 발화하고 기록을 반환한다. duplicatePurchase 버그가 켜져 있으면 purchase는 2건을 반환한다.
 *
 * dataLayer와 로컬 로그는 호출 즉시 기록된다. Amplitude·Supabase 전송은 화면을 막지 않도록
 * 기다리지 않으며, 전송이 확인되면 로그의 targets가 갱신되고 구독자에게 알림이 간다.
 */
export async function trackEvent(
  eventName: EventName,
  properties: Record<string, unknown> = {},
): Promise<TrackedEventRecord[]> {
  if (!isBrowser) return [];

  touchContext();
  if (eventName === 'quiz_completed' && Array.isArray(properties.health_tags)) {
    updateUserHealthTags(toHealthTags(properties.health_tags));
  }

  const user = getDemoUserContext();
  const flags = getQaBugFlags();
  const eventProperties = applyQaBugs(eventName, properties, flags);
  const repeat = eventName === 'purchase' && flags.duplicatePurchase ? 2 : 1;
  const records: TrackedEventRecord[] = [];

  for (let i = 0; i < repeat; i += 1) {
    const pagePath = window.location.pathname;
    const timestamp = new Date().toISOString();
    const payload: Record<string, unknown> = {
      user_id: user.userId,
      session_id: user.sessionId,
      ab_group: user.abGroup,
      health_tags: user.healthTags,
      utm_source: user.utmSource,
      page_path: pagePath,
      timestamp,
      ...eventProperties,
    };
    const record: TrackedEventRecord = {
      id: createId('evt'),
      eventName,
      userId: user.userId,
      sessionId: user.sessionId,
      abGroup: user.abGroup,
      pagePath,
      timestamp,
      // 별도 필드가 없는 공통 속성은 properties에 함께 남겨 세그먼트 분석에 쓴다.
      properties: { health_tags: user.healthTags, utm_source: user.utmSource, ...eventProperties },
      qaWarnings: validateEvent(eventName, eventProperties, eventStore.get()),
      targets: { dataLayer: pushToDataLayer(eventName, payload), amplitude: false, supabase: false },
    };

    eventStore.update((events) => [record, ...events].slice(0, MAX_LOCAL_EVENTS));
    records.push(record);
    void sendToAmplitude(record, payload);
    void sendToSupabase(record);
  }

  return records;
}

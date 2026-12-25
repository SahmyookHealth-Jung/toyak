import {
  createId,
  createPersistentStore,
  getDemoUserContext,
  getTrackedEvents,
  subscribeEventUpdates,
  toHealthTags,
  trackEvent,
} from '@/lib/analytics/tracker';
import { recommendProductsByTags } from '@/lib/data/products';
import { getSupabaseClient } from '@/lib/supabase/client';
import { HEALTH_TAG_LABELS } from '@/lib/types';
import type {
  AbGroup,
  CancelReason,
  CartItem,
  CrmCampaignId,
  CrmMessage,
  DemoUserContext,
  HealthTag,
  RetentionOfferType,
} from '@/lib/types';

// CRM 자동화 엔진 (docs/SPEC.md 4장 시나리오 3종)
//
// triggerCrmScenario()가 메시지 생성 → 인앱 노출 → crm_message_triggered 발화 → crm_logs 저장
// → (대상이면) Webhook 전송까지 처리한다. 화면에서는 crm_message_clicked만 직접 발화하면 된다.
// camp_cart_ab는 파일 하단의 자동 실행 로직이 장바구니 이탈을 감지해 스스로 실행한다.

const isBrowser = typeof window !== 'undefined';

/** 이 금액 이상의 LTV를 가진 구독자가 해지를 시도하면 담당자에게 Webhook으로 알린다. */
export const HIGH_LTV_THRESHOLD = 100_000;

/** 이 금액 이상이거나 정기구독이 포함된 주문은 배송비가 무료다. (장바구니·결제 화면과 같은 기준) */
const FREE_SHIPPING_THRESHOLD = 50_000;

/** 마지막 장바구니 활동 이후 이 시간 동안 결제하지 않으면 이탈로 본다. 시연용으로 짧게 설정했다. */
export const CART_ABANDON_DELAY_MS = 60_000;

/** 구매 없이 같은 장바구니를 유지하는 유저에게 다시 노출하기까지의 최소 간격 */
const CART_ABANDON_COOLDOWN_MS = 24 * 60 * 60 * 1000;

const WEBHOOK_ENDPOINT = '/api/crm/webhook';
const WEBHOOK_TIMEOUT_MS = 6_000;

/**
 * triggerCrmScenario()의 meta로 넘길 수 있는 값. 모두 선택이며 이벤트 속성명(snake_case)도 인식한다.
 * - camp_quiz_nudge: healthTags (생략하면 ctx.healthTags)
 * - camp_cart_ab: cartValue, productName, freeShipping(이미 무료배송 대상인지)
 * - camp_churn_defense: reason, ltvAmount, subscriptionId, subMonths, productName
 */
export interface CrmTriggerMeta {
  healthTags?: HealthTag[];
  cartValue?: number;
  productName?: string;
  freeShipping?: boolean;
  reason?: CancelReason;
  ltvAmount?: number;
  subscriptionId?: string;
  subMonths?: number;
}

export interface CrmLogEntry {
  id: string;
  campaignId: CrmCampaignId;
  userId: string;
  abGroup: AbGroup;
  channel: CrmMessage['channel'];
  /** triggered: 인앱 노출 / sent·skipped·failed: Webhook 전송 결과(skipped는 URL 미설정) */
  status: 'triggered' | 'sent' | 'skipped' | 'failed';
  payload: Record<string, unknown>;
  createdAt: string;
  /** Supabase crm_logs 저장 여부. 미연결이면 false로 남고 로컬에만 보관된다. */
  persisted: boolean;
}

/** /api/crm/webhook 요청 본문 */
export interface CrmWebhookRequest {
  campaignId: CrmCampaignId;
  messageId: string;
  userId: string;
  abGroup: AbGroup;
  title: string;
  healthTags: HealthTag[];
  reason?: CancelReason;
  offerType?: RetentionOfferType;
  subscriptionId?: string;
  productName?: string;
  subMonths?: number;
  ltvAmount?: number;
}

/** /api/crm/webhook 응답 본문 */
export interface CrmWebhookResponse {
  dispatched: boolean;
  /** dispatched가 false일 때의 사유 */
  code?: 'not_configured' | 'invalid_request' | 'forbidden' | 'rate_limited' | 'upstream_error';
}

// ---------------------------------------------------------------------------
// 저장소
// ---------------------------------------------------------------------------

const MAX_CRM_LOGS = 100;
const NO_MESSAGES: CrmMessage[] = [];
const NO_LOGS: CrmLogEntry[] = [];

function parseCampaignItems<T extends { id: string; campaignId: CrmCampaignId }>(raw: unknown): T[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter(
    (item): item is T =>
      typeof item === 'object' &&
      item !== null &&
      typeof item.id === 'string' &&
      typeof item.campaignId === 'string',
  );
}

const messageStore = createPersistentStore<CrmMessage[]>({
  key: 'toyak_crm_messages',
  fallback: NO_MESSAGES,
  parse: (raw) => parseCampaignItems<CrmMessage>(raw),
});

const logStore = createPersistentStore<CrmLogEntry[]>({
  key: 'toyak_crm_logs',
  fallback: NO_LOGS,
  parse: (raw) => parseCampaignItems<CrmLogEntry>(raw),
});

/** 노출 중인 메시지(최신순). 캠페인당 1건만 유지한다. */
export function getActiveCrmMessages(): CrmMessage[] {
  return messageStore.get();
}

/** 발송 이력(최신순, 최대 100건). Supabase 미연결 시의 Fallback 저장소이기도 하다. */
export function getCrmLogs(): CrmLogEntry[] {
  return logStore.get();
}

export function dismissCrmMessage(id: string): void {
  messageStore.update((messages) => messages.filter((message) => message.id !== id));
}

/** 메시지 또는 발송 이력이 바뀌면 호출된다. */
export function subscribeCrmUpdates(listener: () => void): () => void {
  const unsubscribers = [messageStore.subscribe(listener), logStore.subscribe(listener)];
  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}

/** 설문 넛지·장바구니 캠페인의 대상은 "미구매" 유저다. 구매하면 이전에 띄운 메시지를 거둔다. */
function removeMessagesAfterPurchase(): void {
  const lastPurchase = getTrackedEvents().find((event) => event.eventName === 'purchase');
  if (!lastPurchase) return;
  const isObsolete = (message: CrmMessage) =>
    message.campaignId !== 'camp_churn_defense' && message.createdAt <= lastPurchase.timestamp;
  if (messageStore.get().some(isObsolete)) {
    messageStore.update((messages) => messages.filter((message) => !isObsolete(message)));
  }
}

// ---------------------------------------------------------------------------
// 시나리오별 메시지
// ---------------------------------------------------------------------------

type MessageContent = Pick<CrmMessage, 'title' | 'body' | 'ctaLabel' | 'ctaHref' | 'couponCode'>;

function buildQuizNudge(healthTags: HealthTag[]): MessageContent {
  if (healthTags.length === 0) {
    return {
      title: '내 몸에 맞는 조합, 아직 고민 중이신가요?',
      body: '많은 분이 선택한 기본 영양제부터 가볍게 시작해 보세요. 정기구독은 언제나 15% 할인됩니다.',
      ctaLabel: '추천 상품 보기',
      ctaHref: '/products',
    };
  }
  const labels = healthTags.slice(0, 2).map((tag) => HEALTH_TAG_LABELS[tag]).join(', ');
  const [topPick] = recommendProductsByTags(healthTags);
  return {
    title: `${labels} 고민에 맞춘 추천이 준비됐어요`,
    body: `설문 결과 1순위는 '${topPick.name}'입니다. 정기구독으로 시작하면 15% 할인된 ${formatWon(topPick.subscriptionPrice)}에 받아보실 수 있어요.`,
    ctaLabel: '추천 상품 보기',
    ctaHref: `/products/${topPick.id}`,
  };
}

function buildCartOffer(abGroup: AbGroup, meta: CrmTriggerMeta): MessageContent {
  const subject = meta.productName ? `'${meta.productName}'` : '담아두신 영양제';
  if (abGroup === 'A') {
    const saving =
      meta.cartValue && meta.cartValue > 0
        ? ` 지금 장바구니 기준 ${formatWon(Math.round(meta.cartValue * 0.1))}을 아낄 수 있어요.`
        : '';
    return {
      title: '장바구니 상품, 10% 할인으로 만나보세요',
      body: `${subject}에 쓸 수 있는 쿠폰 TOYAK10을 드려요.${saving}`,
      ctaLabel: '10% 할인받고 결제하기',
      ctaHref: '/checkout',
      couponCode: 'TOYAK10',
    };
  }
  if (meta.freeShipping) {
    // 이미 무료배송인 주문에 FREESHIP은 쓸 수 없다. 쿠폰 없이 배송 혜택을 상기시켜 B안의 소구점은 유지한다.
    return {
      title: '무료배송 혜택이 이미 적용되어 있어요',
      body: `${subject}, 지금 주문하면 쿠폰 없이도 배송비 0원으로 받아보실 수 있어요.`,
      ctaLabel: '무료배송으로 결제하기',
      ctaHref: '/checkout',
    };
  }
  return {
    title: '장바구니 상품, 배송비 없이 보내드려요',
    body: `${subject}에 쓸 수 있는 무료배송 쿠폰 FREESHIP을 드려요. 결제할 때 입력하면 배송비 3,000원이 할인됩니다.`,
    ctaLabel: '무료배송으로 결제하기',
    ctaHref: '/checkout',
    couponCode: 'FREESHIP',
  };
}

function buildChurnDefense(reason: CancelReason): MessageContent {
  const offer = getRetentionOfferForReason(reason);
  return {
    title: offer.headline,
    body: offer.description,
    ctaLabel: offer.ctaLabel,
    ctaHref: '/my',
  };
}

export function getRetentionOfferForReason(reason: CancelReason): {
  offerType: RetentionOfferType;
  headline: string;
  description: string;
  ctaLabel: string;
} {
  switch (reason) {
    case 'leftover':
      return {
        offerType: 'pause_1m',
        headline: '아직 영양제가 남으셨나요? 1개월 쉬어가세요',
        description:
          '해지 없이 다음 결제만 한 달 미뤄드립니다. 기존 정기구독 15% 혜택은 그대로 유지됩니다.',
        ctaLabel: '1개월 일시정지 적용하기',
      };
    case 'price':
      return {
        offerType: 'discount_20',
        headline: '다음 달 20% 특별 할인을 적용해 드릴게요',
        description: '가격 부담을 덜어드리기 위해 다음 회차 결제에 즉시 20% 추가 할인을 제공합니다.',
        ctaLabel: '다음 달 20% 할인 받고 유지하기',
      };
    case 'effect':
      return {
        offerType: 'discount_20',
        headline: '기대와 달랐다면, 다음 달은 20% 할인해 드릴게요',
        description:
          '다음 회차를 20% 추가 할인된 가격으로 이어가면서, 건강 설문으로 지금 나에게 맞는 조합인지 다시 확인해 보세요.',
        ctaLabel: '20% 할인으로 한 달 더 이어가기',
      };
    default:
      return {
        offerType: 'discount_20',
        headline: '떠나시기 전에 20% 할인을 준비했어요',
        description: '구독을 유지하시면 다음 회차 결제에 20% 추가 할인을 적용해 드립니다.',
        ctaLabel: '20% 할인 받고 유지하기',
      };
  }
}

function formatWon(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`;
}

// ---------------------------------------------------------------------------
// meta 해석
// ---------------------------------------------------------------------------

function parseMeta(meta: Record<string, unknown>): CrmTriggerMeta {
  const text = (...keys: string[]) => {
    const value = keys.map((key) => meta[key]).find((item) => typeof item === 'string' && item);
    return value as string | undefined;
  };
  const amount = (...keys: string[]) => {
    const value = keys.map((key) => meta[key]).find((item) => Number.isFinite(item));
    return value as number | undefined;
  };
  const reason = text('reason');
  const healthTags = toHealthTags(meta.healthTags ?? meta.health_tags);
  return {
    healthTags: healthTags.length > 0 ? healthTags : undefined,
    cartValue: amount('cartValue', 'cart_value', 'value'),
    productName: text('productName', 'product_name', 'item_name'),
    freeShipping: meta.freeShipping === true || meta.free_shipping === true,
    reason:
      reason === 'price' || reason === 'leftover' || reason === 'effect' || reason === 'other'
        ? reason
        : undefined,
    ltvAmount: amount('ltvAmount', 'ltv_amount'),
    subscriptionId: text('subscriptionId', 'subscription_id'),
    subMonths: amount('subMonths', 'sub_months'),
  };
}

// ---------------------------------------------------------------------------
// 로그 저장 · Webhook 전송
// ---------------------------------------------------------------------------

function recordLog(entry: Omit<CrmLogEntry, 'id' | 'createdAt' | 'persisted'>): void {
  const log: CrmLogEntry = {
    ...entry,
    id: createId('clog'),
    createdAt: new Date().toISOString(),
    persisted: false,
  };
  logStore.update((logs) => [log, ...logs].slice(0, MAX_CRM_LOGS));
  void persistLog(log);
}

async function persistLog(log: CrmLogEntry): Promise<void> {
  try {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client.from('crm_logs').insert({
      campaign_id: log.campaignId,
      user_id: log.userId,
      ab_group: log.abGroup,
      channel: log.channel,
      payload: log.payload,
      status: log.status,
      created_at: log.createdAt,
    });
    if (error) return;
    logStore.update((logs) =>
      logs.map((item) => (item.id === log.id ? { ...item, persisted: true } : item)),
    );
  } catch {
    // 잘못된 URL·네트워크 오류: 로컬 로그만 유지한다.
  }
}

async function dispatchWebhook(request: CrmWebhookRequest): Promise<CrmLogEntry['status']> {
  try {
    const response = await fetch(WEBHOOK_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });
    const result = (await response.json()) as CrmWebhookResponse;
    if (result.dispatched) return 'sent';
    return result.code === 'not_configured' ? 'skipped' : 'failed';
  } catch {
    return 'failed';
  }
}

// ---------------------------------------------------------------------------
// 시나리오 실행
// ---------------------------------------------------------------------------

/**
 * CRM 시나리오를 실행하고 생성된 메시지를 반환한다.
 *
 * 인앱 메시지는 호출 즉시 노출되고, 반환값은 Webhook 결과(webhookDispatched)까지 확정된 뒤 돌아온다.
 * 모달처럼 바로 떠야 하는 UI는 await하지 말고 getRetentionOfferForReason()이나 구독을 사용한다.
 * /admin 시뮬레이터에서는 ctx.abGroup만 바꿔 넘기면 A안과 B안을 모두 확인할 수 있다.
 *
 * Webhook 대상: 설문 넛지 전체, 해지 방어 중 LTV 10만 원 이상.
 */
export async function triggerCrmScenario(
  campaignId: CrmCampaignId,
  ctx: DemoUserContext,
  meta: Record<string, unknown> = {},
): Promise<CrmMessage> {
  const details = parseMeta(meta);
  const reason = details.reason ?? 'other';
  const isChurn = campaignId === 'camp_churn_defense';
  const healthTags = details.healthTags ?? ctx.healthTags;

  let content: MessageContent;
  if (campaignId === 'camp_quiz_nudge') content = buildQuizNudge(healthTags);
  else if (campaignId === 'camp_cart_ab') content = buildCartOffer(ctx.abGroup, details);
  else content = buildChurnDefense(reason);

  const message: CrmMessage = {
    id: createId('crm'),
    campaignId,
    abGroup: ctx.abGroup,
    channel: 'in_app',
    ...content,
    createdAt: new Date().toISOString(),
    webhookDispatched: false,
  };
  if (!isBrowser) return message;

  const offerType = isChurn ? getRetentionOfferForReason(reason).offerType : undefined;
  const logBase = { campaignId, userId: ctx.userId, abGroup: ctx.abGroup };
  const logPayload = {
    message_id: message.id,
    title: message.title,
    health_tags: healthTags,
    ...(message.couponCode && { coupon_code: message.couponCode }),
    // B안은 무료배송 여부에 따라 내용이 달라지므로, 성과를 나눠 볼 수 있게 남긴다.
    ...(campaignId === 'camp_cart_ab' && {
      cart_value: details.cartValue,
      free_shipping: details.freeShipping,
    }),
    ...(isChurn && {
      reason,
      offer_type: offerType,
      subscription_id: details.subscriptionId,
      ltv_amount: details.ltvAmount,
    }),
  };

  messageStore.update((messages) => [
    message,
    ...messages.filter((item) => item.campaignId !== campaignId),
  ]);
  recordLog({ ...logBase, channel: 'in_app', status: 'triggered', payload: logPayload });
  void trackEvent('crm_message_triggered', {
    campaign_id: campaignId,
    ab_group: ctx.abGroup,
    channel: 'in_app',
  });

  const needsWebhook =
    campaignId === 'camp_quiz_nudge' || (isChurn && (details.ltvAmount ?? 0) >= HIGH_LTV_THRESHOLD);
  if (!needsWebhook) return message;

  const status = await dispatchWebhook({
    campaignId,
    messageId: message.id,
    userId: ctx.userId,
    abGroup: ctx.abGroup,
    title: message.title,
    healthTags,
    ...(isChurn && {
      reason,
      offerType,
      subscriptionId: details.subscriptionId,
      productName: details.productName,
      subMonths: details.subMonths,
      ltvAmount: details.ltvAmount,
    }),
  });
  recordLog({ ...logBase, channel: 'webhook', status, payload: logPayload });
  if (status !== 'sent') return message;

  void trackEvent('crm_message_triggered', {
    campaign_id: campaignId,
    ab_group: ctx.abGroup,
    channel: 'webhook',
  });
  const dispatched: CrmMessage = { ...message, webhookDispatched: true };
  messageStore.update((messages) =>
    messages.map((item) => (item.id === message.id ? dispatched : item)),
  );
  return dispatched;
}

// ---------------------------------------------------------------------------
// 장바구니 이탈 자동 실행 (camp_cart_ab)
//
// 조건: 마지막 구매 이후 add_to_cart가 있고, 장바구니가 비어 있지 않으며,
//       CART_ABANDON_DELAY_MS 동안 장바구니 담기·결제 진입이 없을 때.
// 제외: 담은 뒤 이미 쿠폰을 적용한 경우.
// 중복 방지: 한 번 실행하면 구매가 발생하거나 24시간이 지날 때까지 다시 실행하지 않는다.
//            화면이 보이는 탭에서만 실행해 여러 탭의 동시 노출을 막는다.
// ---------------------------------------------------------------------------

/** StoreProvider가 장바구니를 저장하는 LocalStorage 키 */
const CART_STORAGE_KEY = 'toyak_cart_v2';

/** 마지막 자동 실행 시각(ms). 0이면 실행한 적 없음 */
const cartAbandonStore = createPersistentStore<number>({
  key: 'toyak_cart_abandon_at',
  fallback: 0,
  parse: (raw) => (typeof raw === 'number' && Number.isFinite(raw) ? raw : null),
});

function readCart(): CartItem[] {
  try {
    const cart: unknown = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    return Array.isArray(cart) ? (cart as CartItem[]) : [];
  } catch {
    return [];
  }
}

/** 이탈 메시지를 띄울 시각(ms). 대상이 아니면 null */
function getCartAbandonDueAt(): number | null {
  if (readCart().length === 0) return null;

  const events = getTrackedEvents(); // 최신순
  const purchaseIndex = events.findIndex((event) => event.eventName === 'purchase');
  const sincePurchase = purchaseIndex === -1 ? events : events.slice(0, purchaseIndex);
  const addIndex = sincePurchase.findIndex((event) => event.eventName === 'add_to_cart');
  if (addIndex === -1) return null;
  if (sincePurchase.slice(0, addIndex).some((event) => event.eventName === 'apply_coupon')) return null;

  const lastActivity = sincePurchase.find(
    (event) => event.eventName === 'add_to_cart' || event.eventName === 'begin_checkout',
  );
  const dueAt = Date.parse((lastActivity ?? sincePurchase[addIndex]).timestamp) + CART_ABANDON_DELAY_MS;

  const triggeredAt = cartAbandonStore.get();
  const purchasedAt = purchaseIndex === -1 ? 0 : Date.parse(events[purchaseIndex].timestamp);
  if (triggeredAt === 0 || purchasedAt >= triggeredAt) return dueAt;
  return Math.max(dueAt, triggeredAt + CART_ABANDON_COOLDOWN_MS);
}

let cartAbandonTimer: number | undefined;

function scheduleCartAbandonCheck(): void {
  window.clearTimeout(cartAbandonTimer);
  if (document.visibilityState !== 'visible') return;
  const dueAt = getCartAbandonDueAt();
  if (dueAt === null) return;
  cartAbandonTimer = window.setTimeout(runCartAbandonCheck, Math.max(0, dueAt - Date.now()));
}

function runCartAbandonCheck(): void {
  // 기다리는 동안 결제하거나 장바구니를 비웠을 수 있으므로 실행 직전에 다시 판정한다.
  const dueAt = getCartAbandonDueAt();
  if (document.visibilityState !== 'visible' || dueAt === null || dueAt > Date.now()) {
    scheduleCartAbandonCheck();
    return;
  }

  cartAbandonStore.update(() => Date.now());
  const cart = readCart();
  const cartValue = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  void triggerCrmScenario('camp_cart_ab', getDemoUserContext(), {
    cartValue,
    productName: cart.length === 1 ? cart[0].productName : undefined,
    freeShipping:
      cartValue >= FREE_SHIPPING_THRESHOLD ||
      cart.some((item) => item.purchaseType === 'subscription'),
  });
}

if (isBrowser) {
  subscribeEventUpdates(() => {
    removeMessagesAfterPurchase();
    scheduleCartAbandonCheck();
  });
  document.addEventListener('visibilitychange', scheduleCartAbandonCheck);
  scheduleCartAbandonCheck(); // 이탈했다가 다시 방문한 경우
}

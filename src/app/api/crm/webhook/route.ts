import type { CrmWebhookRequest, CrmWebhookResponse } from '@/lib/crm/engine';
import { HEALTH_TAG_LABELS } from '@/lib/types';
import type { CancelReason, CrmCampaignId, HealthTag, RetentionOfferType } from '@/lib/types';

// CRM 알림을 외부 Webhook(Slack / Make / n8n)으로 중계한다.
// CRM_WEBHOOK_URL은 서버에서만 읽으며, 응답이나 오류에 노출하지 않는다.

const UPSTREAM_TIMEOUT_MS = 5_000;
const MAX_BODY_LENGTH = 4_000;
const MAX_TEXT_LENGTH = 200;

// 공개 엔드포인트이므로 외부 채널 도배를 막는 최소한의 제한. 서버 인스턴스 단위로 동작한다.
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
let recentRequests: number[] = [];

const CAMPAIGN_LABELS: Record<CrmCampaignId, string> = {
  camp_quiz_nudge: '설문 후 미구매 넛지',
  camp_cart_ab: '장바구니 이탈 A/B',
  camp_churn_defense: '구독 해지 방어',
};

const REASON_LABELS: Record<CancelReason, string> = {
  price: '가격 부담',
  leftover: '제품이 남음',
  effect: '효과 불만족',
  other: '기타',
};

const OFFER_LABELS: Record<RetentionOfferType, string> = {
  pause_1m: '1개월 일시정지',
  discount_20: '다음 달 20% 할인',
};

function reply(body: CrmWebhookResponse, status = 200): Response {
  return Response.json(body, { status });
}

function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

function isRateLimited(): boolean {
  const now = Date.now();
  recentRequests = recentRequests.filter((time) => now - time < RATE_WINDOW_MS);
  if (recentRequests.length >= RATE_LIMIT) return true;
  recentRequests.push(now);
  return false;
}

function isKeyOf<T extends object>(value: unknown, labels: T): value is keyof T {
  return typeof value === 'string' && Object.hasOwn(labels, value);
}

function toText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, MAX_TEXT_LENGTH) : undefined;
}

function toAmount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function parseRequest(raw: string): CrmWebhookRequest | null {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    body = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  const messageId = toText(body.messageId);
  const userId = toText(body.userId);
  const title = toText(body.title);
  const { campaignId, abGroup, reason, offerType, healthTags } = body;
  if (!messageId || !userId || !title) return null;
  if (!isKeyOf(campaignId, CAMPAIGN_LABELS)) return null;
  if (abGroup !== 'A' && abGroup !== 'B') return null;

  return {
    campaignId,
    messageId,
    userId,
    abGroup,
    title,
    healthTags: Array.isArray(healthTags)
      ? healthTags.filter((tag): tag is HealthTag => isKeyOf(tag, HEALTH_TAG_LABELS)).slice(0, 5)
      : [],
    reason: isKeyOf(reason, REASON_LABELS) ? reason : undefined,
    offerType: isKeyOf(offerType, OFFER_LABELS) ? offerType : undefined,
    subscriptionId: toText(body.subscriptionId),
    productName: toText(body.productName),
    subMonths: toAmount(body.subMonths),
    ltvAmount: toAmount(body.ltvAmount),
  };
}

/** Slack 제어 문자를 이스케이프해 <!channel> 같은 멘션 주입을 막는다. */
function escapeSlack(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildText(data: CrmWebhookRequest): string {
  const isChurn = data.campaignId === 'camp_churn_defense';
  const lines: (string | false | undefined)[] = [
    isChurn ? '[ToYak] 고가치 구독자 해지 알림' : `[ToYak] ${CAMPAIGN_LABELS[data.campaignId]}`,
    `유저: ${data.userId} (${data.abGroup}그룹)`,
    data.productName && `구독 상품: ${data.productName}`,
    data.ltvAmount !== undefined &&
      `LTV: ${data.ltvAmount.toLocaleString('ko-KR')}원${data.subMonths !== undefined ? ` / ${data.subMonths}개월 구독` : ''}`,
    data.reason && `해지 사유: ${REASON_LABELS[data.reason]}`,
    data.offerType && `제안한 오퍼: ${OFFER_LABELS[data.offerType]}`,
    data.healthTags.length > 0 &&
      `건강 고민: ${data.healthTags.map((tag) => HEALTH_TAG_LABELS[tag]).join(', ')}`,
    `노출 메시지: ${data.title}`,
  ];
  return lines.filter(Boolean).join('\n');
}

export async function POST(request: Request): Promise<Response> {
  if (isCrossOrigin(request)) return reply({ dispatched: false, code: 'forbidden' }, 403);

  const raw = await request.text();
  const data = raw.length <= MAX_BODY_LENGTH ? parseRequest(raw) : null;
  if (!data) return reply({ dispatched: false, code: 'invalid_request' }, 400);

  // 미설정은 오류가 아니라 정상적인 데모 상태이므로 200으로 응답한다.
  const webhookUrl = process.env.CRM_WEBHOOK_URL?.trim();
  if (!webhookUrl) return reply({ dispatched: false, code: 'not_configured' });

  if (isRateLimited()) return reply({ dispatched: false, code: 'rate_limited' }, 429);

  try {
    const isSlack = new URL(webhookUrl).hostname === 'hooks.slack.com';
    const text = buildText(data);
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Slack은 text만, Make·n8n은 분기에 쓸 수 있도록 원본 필드도 함께 보낸다.
      body: JSON.stringify(isSlack ? { text: escapeSlack(text) } : { text, ...data }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (response.ok) return reply({ dispatched: true });
    console.error(`[ToYak] CRM Webhook 응답 오류: HTTP ${response.status}`);
  } catch (error) {
    // 오류 메시지에 URL이 섞일 수 있어 이름만 남긴다.
    console.error(`[ToYak] CRM Webhook 전송 실패: ${error instanceof Error ? error.name : 'unknown'}`);
  }
  return reply({ dispatched: false, code: 'upstream_error' }, 502);
}

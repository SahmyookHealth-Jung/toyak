import type {
  CancelReason,
  CrmCampaignId,
  CrmMessage,
  DemoUserContext,
  RetentionOfferType,
} from '@/lib/types';

// Contract stub — Claude Code will implement CRM 3 scenarios, A/B branching,
// Supabase crm_logs persistence, and Webhook dispatch.

export function getActiveCrmMessages(): CrmMessage[] {
  return [];
}

export function dismissCrmMessage(_id: string): void {
  // Implemented by Claude Code
}

export function subscribeCrmUpdates(_listener: () => void): () => void {
  return () => {};
}

export async function triggerCrmScenario(
  campaignId: CrmCampaignId,
  ctx: DemoUserContext,
  meta?: Record<string, unknown>,
): Promise<CrmMessage> {
  return {
    id: `crm_${Date.now()}`,
    campaignId,
    abGroup: ctx.abGroup,
    channel: 'in_app',
    title: 'ToYak 맞춤 안내',
    body: String(meta?.preview ?? '맞춤 혜택이 도착했습니다.'),
    ctaLabel: '확인하기',
    ctaHref: '/products',
    createdAt: new Date().toISOString(),
  };
}

export function getRetentionOfferForReason(reason: CancelReason): {
  offerType: RetentionOfferType;
  headline: string;
  description: string;
  ctaLabel: string;
} {
  if (reason === 'leftover') {
    return {
      offerType: 'pause_1m',
      headline: '아직 영양제가 남으셨나요? 1개월 쉬어가세요',
      description: '해지 없이 다음 결제만 한 달 미뤄드립니다. 기존 정기구독 15% 혜택은 그대로 유지됩니다.',
      ctaLabel: '1개월 일시정지 적용하기',
    };
  }
  return {
    offerType: 'discount_20',
    headline: '다음 달 20% 특별 할인을 적용해 드릴게요',
    description: '가격 부담을 덜어드리기 위해 다음 회차 결제에 즉시 20% 추가 할인을 제공합니다.',
    ctaLabel: '다음 달 20% 할인 받고 유지하기',
  };
}

import type {
  DemoUserContext,
  EventName,
  HealthTag,
  QaBugFlags,
  TrackedEventRecord,
} from '@/lib/types';

// Contract stub — Claude Code will implement full GTM dataLayer, Amplitude SDK,
// Supabase event_logs persistence, QA bug simulation & validator logic.

export const DEFAULT_QA_BUG_FLAGS: QaBugFlags = {
  duplicatePurchase: false,
  stringPrice: false,
  missingParam: false,
};

export function initAnalytics(): void {
  // Implemented by Claude Code
}

export function getDemoUserContext(): DemoUserContext {
  return {
    userId: 'usr_demo_001',
    sessionId: 'ses_demo_001',
    abGroup: 'A',
    healthTags: [],
    utmSource: 'direct',
  };
}

export function updateUserHealthTags(_tags: HealthTag[]): DemoUserContext {
  return getDemoUserContext();
}

export function getQaBugFlags(): QaBugFlags {
  return { ...DEFAULT_QA_BUG_FLAGS };
}

export function setQaBugFlags(_flags: Partial<QaBugFlags>): QaBugFlags {
  return { ...DEFAULT_QA_BUG_FLAGS };
}

export function getTrackedEvents(): TrackedEventRecord[] {
  return [];
}

export function clearTrackedEvents(): void {
  // Implemented by Claude Code
}

export function subscribeEventUpdates(_listener: () => void): () => void {
  return () => {};
}

export async function trackEvent(
  eventName: EventName,
  properties: Record<string, unknown> = {},
): Promise<TrackedEventRecord[]> {
  const ctx = getDemoUserContext();
  return [
    {
      id: `evt_${Date.now()}`,
      eventName,
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      abGroup: ctx.abGroup,
      pagePath: typeof window !== 'undefined' ? window.location.pathname : '/',
      timestamp: new Date().toISOString(),
      properties,
      qaWarnings: [],
      targets: { dataLayer: false, amplitude: false, supabase: false },
    },
  ];
}

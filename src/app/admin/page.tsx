'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Play,
  Trash2,
  Bug,
  Send,
  Database,
  History,
} from 'lucide-react';
import { calculateSubscriptionMrr, useStore } from '@/components/StoreProvider';
import {
  DEFAULT_QA_BUG_FLAGS,
  clearTrackedEvents,
  getDemoUserContext,
  getIntegrationStatus,
  getQaBugFlags,
  setQaBugFlags,
  subscribeEventUpdates,
} from '@/lib/analytics/tracker';
import { triggerCrmScenario, type CrmLogEntry } from '@/lib/crm/engine';
import type { AbGroup, CrmCampaignId, EventName, QaBugFlags } from '@/lib/types';

const getServerQaBugFlags = (): QaBugFlags => DEFAULT_QA_BUG_FLAGS;

const FUNNEL_STEPS: { event: EventName; label: string }[] = [
  { event: 'quiz_started', label: '설문 시작' },
  { event: 'quiz_completed', label: '설문 완료' },
  { event: 'view_item', label: '상품 상세 조회' },
  { event: 'add_to_cart', label: '장바구니 담기' },
  { event: 'begin_checkout', label: '결제 진입' },
  { event: 'purchase', label: '구매 완료' },
];

const QA_BUG_ITEMS: { key: keyof QaBugFlags; title: string; desc: string }[] = [
  {
    key: 'duplicatePurchase',
    title: 'bug_duplicate_purchase',
    desc: 'purchase 이벤트 2회 중복 발화 → 매출 2배 과다 집계 재현',
  },
  {
    key: 'stringPrice',
    title: 'bug_string_price',
    desc: 'add_to_cart / purchase의 value를 "39000원" 문자열로 전송 → 타입 오류 재현',
  },
  {
    key: 'missingParam',
    title: 'bug_missing_param',
    desc: 'add_to_cart에서 purchase_type·currency 누락 → 구독 전환 분석 누락 재현',
  },
];

const CRM_SIMULATORS: {
  id: CrmCampaignId;
  title: string;
  triggerLabel: string;
  desc: string;
}[] = [
  {
    id: 'camp_quiz_nudge',
    title: '설문 완료 미구매 넛지',
    triggerLabel: 'quiz_completed',
    desc: '유저의 건강 고민 태그 기반 개인화 인앱 배너 및 Webhook 발송',
  },
  {
    id: 'camp_cart_ab',
    title: '장바구니 이탈 A/B 테스트',
    triggerLabel: 'add_to_cart',
    desc: 'A안(TOYAK10 10% 쿠폰) vs B안(FREESHIP 무료배송) 분기 테스트',
  },
  {
    id: 'camp_churn_defense',
    title: 'VIP 구독 해지 Webhook 알림',
    triggerLabel: 'subscription_canceled',
    desc: 'LTV 10만 원 이상 고가치 고객 이탈 시 외부 Webhook(/api/crm/webhook) 전송',
  },
];

const CRM_STATUS_META: Record<CrmLogEntry['status'], { label: string; className: string }> = {
  triggered: { label: '인앱 노출', className: 'bg-[#EDF7F0] text-[#14532D]' },
  sent: { label: 'Webhook 전송됨', className: 'bg-[#14532D] text-white' },
  skipped: { label: 'URL 미설정', className: 'bg-[#FEF3C7] text-[#92400E]' },
  failed: { label: '전송 실패', className: 'bg-[#FFE4E6] text-[#9F1239]' },
};

export default function AdminGrowthLabPage() {
  const { trackedEvents, crmLogs, subscriptions, userContext } = useStore();
  const bugFlags = useSyncExternalStore(
    subscribeEventUpdates,
    getQaBugFlags,
    getServerQaBugFlags,
  );

  const [onlyWarnings, setOnlyWarnings] = useState(false);
  const [cartAbVariant, setCartAbVariant] = useState<AbGroup>('A');
  const [simFeedback, setSimFeedback] = useState<string | null>(null);

  const warningCount = useMemo(
    () => trackedEvents.reduce((acc, e) => acc + e.qaWarnings.length, 0),
    [trackedEvents],
  );

  const activeMrr = useMemo(
    () =>
      subscriptions
        .filter((s) => s.status === 'active')
        .reduce((sum, s) => sum + calculateSubscriptionMrr(s.monthlyPrice, s.cycleDays), 0),
    [subscriptions],
  );

  const totalLtv = useMemo(
    () => subscriptions.reduce((sum, s) => sum + s.ltvAmount, 0),
    [subscriptions],
  );

  const funnelCounts = useMemo(() => {
    const counts = FUNNEL_STEPS.map((step) => ({
      ...step,
      count: trackedEvents.filter((e) => e.eventName === step.event).length,
    }));
    const max = Math.max(1, ...counts.map((c) => c.count));
    return counts.map((c) => ({ ...c, pct: Math.round((c.count / max) * 100) }));
  }, [trackedEvents]);

  const visibleEvents = useMemo(
    () => (onlyWarnings ? trackedEvents.filter((e) => e.qaWarnings.length > 0) : trackedEvents),
    [trackedEvents, onlyWarnings],
  );

  const handleToggleBug = (key: keyof QaBugFlags) => {
    setQaBugFlags({ [key]: !bugFlags[key] });
  };

  const handleRunCrmSimulator = async (campaignId: CrmCampaignId) => {
    const ctx = getDemoUserContext();
    const targetCtx =
      campaignId === 'camp_cart_ab' ? { ...ctx, abGroup: cartAbVariant } : ctx;

    const meta =
      campaignId === 'camp_churn_defense'
        ? {
            subscriptionId: 'sub_001',
            productName: '액티브 비타민 B 콤플렉스',
            reason: 'price',
            subMonths: 4,
            ltvAmount: 115600,
          }
        : campaignId === 'camp_cart_ab'
          ? { cartValue: 59500, itemCount: 2 }
          : { healthTags: ctx.healthTags.length > 0 ? ctx.healthTags : ['fatigue', 'eye'] };

    const msg = await triggerCrmScenario(campaignId, targetCtx, meta);
    setSimFeedback(
      `[${msg.campaignId}] Group ${msg.abGroup} 실행 완료 (${
        msg.webhookDispatched ? 'in_app + webhook' : 'in_app'
      }${msg.couponCode ? ` · 쿠폰 ${msg.couponCode}` : ''})`,
    );
  };

  const handleClear = () => {
    clearTrackedEvents();
  };

  const integration = getIntegrationStatus();

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F7F8F9] py-10 sm:py-14">
      <div className="mx-auto max-w-[1080px] px-5 sm:px-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF7F0] px-3 py-1 text-[12px] font-semibold text-[#14532D]">
              <Activity className="h-3.5 w-3.5" />
              ToYak Growth &amp; CRM Console
            </div>
            <h1 className="mt-2.5 text-[28px] font-bold tracking-[-0.03em] text-[#191F28] sm:text-[32px]">
              실시간 트래킹 QA · CRM 자동화 검증
            </h1>
          </div>

          {/* Connected stack status pills + CSM Dashboard link */}
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <Link
              href="/csm"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#14532D] px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-[#0F3F22]"
            >
              <span>CSM 대시보드</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                integration.gtm
                  ? 'border-[#D8E8DD] bg-[#EDF7F0] text-[#14532D]'
                  : 'border-[#E5E8EB] bg-white text-[#6B7684]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  integration.gtm ? 'bg-[#14532D]' : 'bg-[#9CA3AF]'
                }`}
              />
              GTM {integration.gtm ? 'Connected' : 'Local DataLayer'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                integration.amplitude
                  ? 'border-[#D8E8DD] bg-[#EDF7F0] text-[#14532D]'
                  : 'border-[#E5E8EB] bg-white text-[#6B7684]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  integration.amplitude ? 'bg-[#14532D]' : 'bg-[#9CA3AF]'
                }`}
              />
              Amplitude {integration.amplitude ? 'Connected' : 'Fallback'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                integration.supabase
                  ? 'border-[#D8E8DD] bg-[#EDF7F0] text-[#14532D]'
                  : 'border-[#E5E8EB] bg-white text-[#6B7684]'
              }`}
            >
              <Database className="h-3 w-3" />
              Supabase {integration.supabase ? 'Connected' : 'Local Mode'}
            </span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-5">
            <p className="text-[12px] font-semibold text-[#6B7684]">수집된 이벤트</p>
            <p className="mt-2 text-[28px] font-bold text-[#191F28] tabular-nums">
              {trackedEvents.length}
            </p>
            <p className="mt-1 text-[12px] text-[#8B95A1]">Taxonomy 16종 기준</p>
          </div>

          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-5">
            <p className="text-[12px] font-semibold text-[#6B7684]">QA 위반 감지</p>
            <p
              className={`mt-2 text-[28px] font-bold tabular-nums ${
                warningCount > 0 ? 'text-[#E11D48]' : 'text-[#14532D]'
              }`}
            >
              {warningCount}건
            </p>
            <p className="mt-1 text-[12px] text-[#8B95A1]">
              {warningCount > 0 ? '실시간 스키마 오류 탐지됨' : '모든 이벤트 스키마 정상'}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-5">
            <p className="text-[12px] font-semibold text-[#6B7684]">CRM 발송 이력</p>
            <p className="mt-2 text-[28px] font-bold text-[#191F28] tabular-nums">
              {crmLogs.length}건
            </p>
            <p className="mt-1 text-[12px] text-[#8B95A1]">누적 인앱 · Webhook 기록</p>
          </div>

          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-5">
            <p className="text-[12px] font-semibold text-[#6B7684]">세션 · 구독 지표</p>
            <p className="mt-2 font-mono text-[14px] font-bold text-[#191F28]">
              Group {userContext.abGroup} · {userContext.userId.slice(0, 12)}
            </p>
            <p className="mt-1 text-[12px] text-[#4E5968] tabular-nums">
              MRR {activeMrr.toLocaleString()}원 · LTV {totalLtv.toLocaleString()}원
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#8B95A1]">
              Tags:{' '}
              {userContext.healthTags.length > 0 ? userContext.healthTags.join(', ') : '미수집'}
            </p>
          </div>
        </div>

        {/* Funnel + QA Bug Toggle */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Funnel summary */}
          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-6 lg:col-span-6">
            <h2 className="text-[16px] font-bold text-[#191F28]">실시간 커머스 퍼널</h2>
            <p className="mt-1 text-[13px] text-[#6B7684]">
              현재 세션에서 발생한 핵심 전환 단계별 이벤트 집계입니다.
            </p>

            <div className="mt-6 space-y-3.5">
              {funnelCounts.map((item) => (
                <div key={item.event}>
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-[#333D4B]">
                      {item.label}{' '}
                      <code className="ml-1 font-mono text-[11px] text-[#8B95A1]">
                        {item.event}
                      </code>
                    </span>
                    <span className="font-bold text-[#191F28] tabular-nums">{item.count}</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F0F2F5]">
                    <div
                      className="h-full rounded-full bg-[#14532D] transition-all duration-300"
                      style={{ width: `${item.count > 0 ? Math.max(6, item.pct) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* QA Intentional Bug Switches */}
          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-6 lg:col-span-6">
            <div className="flex items-center gap-2">
              <Bug className="h-4 w-4 text-[#E11D48]" />
              <h2 className="text-[16px] font-bold text-[#191F28]">
                마테크 QA 결함 시뮬레이터 (ON/OFF)
              </h2>
            </div>
            <p className="mt-1 text-[13px] text-[#6B7684]">
              버그를 켠 뒤 장바구니·결제를 진행하면 아래 Validator가 스키마 위반을 즉시 탐지합니다.
            </p>

            <div className="mt-5 space-y-3">
              {QA_BUG_ITEMS.map((item) => {
                const enabled = bugFlags[item.key];
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-4 rounded-xl border p-4 transition-colors ${
                      enabled
                        ? 'border-[#FECDD3] bg-[#FFF1F2]/60'
                        : 'border-[#F0F2F5] bg-[#FAFBFC]'
                    }`}
                  >
                    <div>
                      <code className="font-mono text-[13px] font-bold text-[#191F28]">
                        {item.title}
                      </code>
                      <p className="mt-0.5 text-[12px] text-[#4E5968]">{item.desc}</p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => handleToggleBug(item.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                        enabled ? 'bg-[#E11D48]' : 'bg-[#D1D6DB]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* CRM Scenario 3-Pack Simulator */}
        <div className="mt-6 rounded-2xl border border-[#E5E8EB] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-[#14532D]" />
              <h2 className="text-[16px] font-bold text-[#191F28]">
                CRM 자동화 시나리오 3종 즉시 실행
              </h2>
            </div>
            {simFeedback ? (
              <span className="rounded-full bg-[#EDF7F0] px-3 py-1 text-[12px] font-semibold text-[#14532D]">
                {simFeedback}
              </span>
            ) : null}
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {CRM_SIMULATORS.map((sim) => (
              <div
                key={sim.id}
                className="flex flex-col justify-between rounded-xl border border-[#E5E8EB] bg-[#FAFBFC] p-4"
              >
                <div>
                  <code className="font-mono text-[11px] font-semibold text-[#14532D]">
                    {sim.triggerLabel}
                  </code>
                  <h3 className="mt-1 text-[15px] font-bold text-[#191F28]">{sim.title}</h3>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#4E5968]">{sim.desc}</p>

                  {sim.id === 'camp_cart_ab' ? (
                    <div className="mt-3 inline-flex rounded-full border border-[#E5E8EB] bg-white p-0.5">
                      {(['A', 'B'] as AbGroup[]).map((group) => (
                        <button
                          key={group}
                          type="button"
                          onClick={() => setCartAbVariant(group)}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                            cartAbVariant === group
                              ? 'bg-[#14532D] text-white'
                              : 'text-[#6B7684] hover:text-[#191F28]'
                          }`}
                        >
                          {group === 'A' ? 'A안 (10% 쿠폰)' : 'B안 (무료배송)'}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => void handleRunCrmSimulator(sim.id)}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#191F28] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#333D4B]"
                >
                  <Play className="h-3 w-3 fill-white" /> 시나리오 트리거
                </button>
              </div>
            ))}
          </div>

          {/* CRM Delivery History */}
          <div className="mt-6 border-t border-[#F0F2F5] pt-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#191F28]">
                <History className="h-4 w-4 text-[#4E5968]" />
                최근 CRM 발송 이력 ({crmLogs.length}건)
              </div>
              <span className="text-[12px] text-[#8B95A1]">
                인앱 배너를 닫아도 누적 발송 이력은 유지됩니다.
              </span>
            </div>

            {crmLogs.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-[#E5E8EB] py-6 text-center text-[12px] text-[#8B95A1]">
                아직 CRM 발송 이력이 없습니다. 위 시뮬레이터 또는 설문·구독 해지를 실행해 보세요.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#F0F2F5] overflow-hidden rounded-xl border border-[#E5E8EB] bg-[#FAFBFC]">
                {crmLogs.slice(0, 12).map((log) => {
                  const statusMeta = CRM_STATUS_META[log.status];
                  return (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12px]"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-mono font-semibold text-[#191F28]">
                          {log.campaignId}
                        </code>
                        <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#4E5968] ring-1 ring-[#E5E8EB]">
                          Group {log.abGroup}
                        </span>
                        <span className="font-mono text-[11px] text-[#6B7684]">{log.channel}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-[11px] text-[#8B95A1] tabular-nums">
                        <span className={log.persisted ? 'font-semibold text-[#14532D]' : ''}>
                          Supabase {log.persisted ? '저장됨' : '미저장'}
                        </span>
                        <span className="font-mono">
                          {new Date(log.createdAt).toLocaleTimeString('ko-KR')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Live Event Stream & QA Validator */}
        <div className="mt-6 rounded-2xl border border-[#E5E8EB] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-[#191F28]">
                실시간 Event Stream &amp; QA Validator
              </h2>
              <p className="mt-0.5 text-[12px] text-[#6B7684]">
                최신 이벤트가 상단에 표시됩니다. 마이페이지 구독 해지 시뮬레이션(LTV 10만 원 이상)도
                이곳에서 실시간으로 검증할 수 있습니다.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyWarnings((v) => !v)}
                className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                  onlyWarnings
                    ? 'bg-[#E11D48] text-white'
                    : 'border border-[#E5E8EB] bg-white text-[#4E5968] hover:text-[#191F28]'
                }`}
              >
                QA 경고만 보기 ({warningCount})
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 rounded-full border border-[#E5E8EB] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#6B7684] hover:text-[#191F28]"
              >
                <Trash2 className="h-3.5 w-3.5" /> 초기화
              </button>
            </div>
          </div>

          {visibleEvents.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#E5E8EB] py-12 text-center text-[13px] text-[#8B95A1]">
              {onlyWarnings
                ? '감지된 QA 위반 이벤트가 없습니다.'
                : '아직 수집된 이벤트가 없습니다. 위 CRM 시뮬레이터를 누르거나 스토어에서 상품을 클릭해 보세요.'}
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {visibleEvents.map((evt) => (
                <div
                  key={evt.id}
                  className={`rounded-xl border p-4 ${
                    evt.qaWarnings.length > 0
                      ? 'border-[#FECDD3] bg-[#FFF1F2]/40'
                      : 'border-[#F0F2F5] bg-[#FAFBFC]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded-md bg-[#191F28] px-2 py-0.5 font-mono text-[12px] font-semibold text-white">
                        {evt.eventName}
                      </code>
                      <span className="font-mono text-[12px] text-[#6B7684]">{evt.pagePath}</span>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#4E5968] ring-1 ring-[#E5E8EB]">
                        Group {evt.abGroup}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {/* Delivery targets */}
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${
                          evt.targets.dataLayer
                            ? 'bg-[#EDF7F0] text-[#14532D]'
                            : 'bg-[#F0F2F5] text-[#8B95A1]'
                        }`}
                      >
                        dataLayer {evt.targets.dataLayer ? '✓' : '—'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${
                          evt.targets.amplitude
                            ? 'bg-[#EDF7F0] text-[#14532D]'
                            : 'bg-[#F0F2F5] text-[#8B95A1]'
                        }`}
                      >
                        Amplitude {evt.targets.amplitude ? '✓' : '—'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${
                          evt.targets.supabase
                            ? 'bg-[#EDF7F0] text-[#14532D]'
                            : 'bg-[#F0F2F5] text-[#8B95A1]'
                        }`}
                      >
                        Supabase {evt.targets.supabase ? '✓' : '—'}
                      </span>

                      {evt.qaWarnings.length === 0 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#14532D]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> QA Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#E11D48]">
                          <AlertTriangle className="h-3.5 w-3.5" /> QA 위반 {evt.qaWarnings.length}건
                        </span>
                      )}
                      <span className="font-mono text-[#8B95A1] tabular-nums">
                        {new Date(evt.timestamp).toLocaleTimeString('ko-KR')}
                      </span>
                    </div>
                  </div>

                  {/* QA Warnings */}
                  {evt.qaWarnings.length > 0 ? (
                    <div className="mt-2.5 space-y-1">
                      {evt.qaWarnings.map((w, idx) => (
                        <div
                          key={`${evt.id}-w-${idx}`}
                          className="rounded-lg bg-[#FFE4E6] px-3 py-1.5 text-[12px] font-medium text-[#9F1239]"
                        >
                          [{w.code}] <code className="font-mono font-bold">{w.field}</code> —{' '}
                          {w.message}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* Compact JSON payload */}
                  <pre className="mt-2.5 overflow-x-auto rounded-lg bg-white p-3 font-mono text-[11px] leading-relaxed text-[#333D4B] ring-1 ring-[#EEF0F2]">
                    {JSON.stringify(evt.properties, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

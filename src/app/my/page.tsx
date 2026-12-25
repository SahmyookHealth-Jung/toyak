'use client';

import { useState } from 'react';
import { Calendar, CheckCircle2, PauseCircle, RotateCcw, ShieldAlert, X } from 'lucide-react';
import { calculateSubscriptionMrr, useStore } from '@/components/StoreProvider';
import { ProductVisual } from '@/components/ProductVisual';
import { trackEvent } from '@/lib/analytics/tracker';
import { getCrmLogs, getRetentionOfferForReason } from '@/lib/crm/engine';
import type { CancelReason, Subscription, SubscriptionCycleDays } from '@/lib/types';

const CANCEL_REASONS: { value: CancelReason; label: string; sub: string }[] = [
  { value: 'leftover', label: '영양제가 아직 남아 있어요', sub: '섭취 속도에 비해 배송이 빨랐어요' },
  { value: 'price', label: '월 구독료가 조금 부담돼요', sub: '가격 할인이나 조정이 필요해요' },
  { value: 'effect', label: '아직 체감 효과를 잘 모르겠어요', sub: '다른 성분으로 바꿔보고 싶어요' },
  { value: 'other', label: '기타 사유', sub: '잠시 쉬었다가 다시 시작할게요' },
];

export default function MyPage() {
  const {
    subscriptions,
    orders,
    updateSubscriptionCycle,
    pauseSubscription,
    applyRetentionOffer,
    cancelSubscription,
    reactivateSubscription,
  } = useStore();

  const [modalSub, setModalSub] = useState<Subscription | null>(null);
  const [modalStep, setModalStep] = useState<'reason' | 'offer'>('reason');
  const [selectedReason, setSelectedReason] = useState<CancelReason | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const activeSubs = subscriptions.filter((s) => s.status === 'active');
  const monthlyMrr = activeSubs.reduce(
    (sum, s) => sum + calculateSubscriptionMrr(s.monthlyPrice, s.cycleDays),
    0,
  );
  const totalLtv = subscriptions.reduce((sum, s) => sum + s.ltvAmount, 0);

  const handleDirectPause = (sub: Subscription) => {
    pauseSubscription(sub.id);
    setFeedbackBanner(
      `${sub.productName} 구독이 1개월 일시정지되었으며, 다음 결제일이 1개월 뒤로 미뤄졌습니다.`,
    );
  };

  const openCancelModal = (sub: Subscription) => {
    setModalSub(sub);
    setModalStep('reason');
    setSelectedReason(null);
    void trackEvent('cancel_intent_clicked', {
      subscription_id: sub.id,
      sub_months: sub.subMonths,
      ltv_amount: sub.ltvAmount,
    });
  };

  const handleSelectReason = (reason: CancelReason) => {
    if (!modalSub) return;
    setSelectedReason(reason);
    void trackEvent('cancel_reason_selected', {
      subscription_id: modalSub.id,
      reason,
    });
    setModalStep('offer');
  };

  const handleAcceptOffer = () => {
    if (!modalSub || !selectedReason) return;
    const offer = getRetentionOfferForReason(selectedReason);
    const savedMonthly = calculateSubscriptionMrr(modalSub.monthlyPrice, modalSub.cycleDays);
    applyRetentionOffer(modalSub.id, offer.offerType);
    setFeedbackBanner(
      offer.offerType === 'pause_1m'
        ? `${modalSub.productName} 구독이 1개월 일시정지되었으며 다음 결제일이 1개월 뒤로 미뤄졌습니다. (월 환산 유지 금액: ${savedMonthly.toLocaleString()}원)`
        : `${modalSub.productName} 다음 결제에 20% 할인이 적용되었습니다. (월 환산 유지 금액: ${savedMonthly.toLocaleString()}원)`,
    );
    setModalSub(null);
  };

  const handleConfirmCancel = () => {
    if (!modalSub || !selectedReason) return;
    const targetSub = modalSub;
    const cancelPromise = cancelSubscription(targetSub.id, selectedReason);
    setFeedbackBanner(`${targetSub.productName} 구독이 해지되었습니다.`);
    setModalSub(null);

    void cancelPromise.then((msg) => {
      if (!msg) return;
      if (msg.webhookDispatched) {
        setFeedbackBanner(
          `${targetSub.productName} 구독이 해지되었습니다. 담당자 알림이 전송되었습니다.`,
        );
        return;
      }
      const webhookLog = getCrmLogs().find(
        (log) =>
          log.channel === 'webhook' &&
          log.campaignId === 'camp_churn_defense' &&
          log.payload.message_id === msg.id,
      );
      if (webhookLog?.status === 'skipped') {
        setFeedbackBanner(
          `${targetSub.productName} 구독이 해지되었습니다. (외부 알림 미설정: URL 미등록)`,
        );
      } else if (webhookLog?.status === 'failed') {
        setFeedbackBanner(
          `${targetSub.productName} 구독이 해지되었습니다. (외부 알림 연결 실패)`,
        );
      }
    });
  };

  const currentOffer = selectedReason ? getRetentionOfferForReason(selectedReason) : null;

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F9FAFB] py-12 sm:py-16">
      <div className="mx-auto max-w-[1080px] px-5 sm:px-6">
        <div>
          <p className="text-[13px] font-semibold text-[#14532D]">My Subscription</p>
          <h1 className="mt-1 text-[30px] font-bold tracking-[-0.03em] text-[#191F28]">
            구독 및 배송 주기 관리
          </h1>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-5">
            <p className="text-[13px] font-medium text-[#6B7684]">이용 중인 구독</p>
            <p className="mt-2 text-[26px] font-bold tracking-[-0.02em] text-[#191F28] tabular-nums">
              {activeSubs.length}건
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-5">
            <p className="text-[13px] font-medium text-[#6B7684]">월 환산 구독 금액</p>
            <p className="mt-2 text-[26px] font-bold tracking-[-0.02em] text-[#191F28] tabular-nums">
              {monthlyMrr.toLocaleString()}원
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-5">
            <p className="text-[13px] font-medium text-[#6B7684]">누적 결제 금액</p>
            <p className="mt-2 text-[26px] font-bold tracking-[-0.02em] text-[#14532D] tabular-nums">
              {totalLtv.toLocaleString()}원
            </p>
          </div>
        </div>

        {feedbackBanner ? (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-[#D8E8DD] bg-[#EDF7F0] px-5 py-3.5 text-[14px] font-medium text-[#14532D]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedbackBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="rounded-full p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {/* Subscriptions List */}
        <div className="mt-8 space-y-4">
          {subscriptions.map((sub) => {
            const mrrAmount = calculateSubscriptionMrr(sub.monthlyPrice, sub.cycleDays);
            return (
              <div
                key={sub.id}
                className="rounded-2xl border border-[#E5E8EB] bg-white p-6 transition-all"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <ProductVisual productId={sub.productId} size="sm" className="shrink-0" />

                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          sub.status === 'active'
                            ? 'bg-[#EDF7F0] text-[#14532D]'
                            : sub.status === 'paused'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#F3F4F6] text-[#6B7684]'
                        }`}
                      >
                        {sub.status === 'active'
                          ? '구독 중'
                          : sub.status === 'paused'
                            ? '1개월 일시정지'
                            : '해지됨'}
                      </span>

                      {sub.ltvAmount >= 100000 ? (
                        <span className="rounded-full bg-[#191F28] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          우수 구독 · 누적 {sub.ltvAmount.toLocaleString()}원
                        </span>
                      ) : (
                        <span className="text-[12px] text-[#8B95A1] tabular-nums">
                          {sub.subMonths}개월째 · 누적 {sub.ltvAmount.toLocaleString()}원
                        </span>
                      )}

                      {sub.retentionOffer === 'discount_20' ? (
                        <span className="rounded-full bg-[#EDF7F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
                          다음 회차 20% 할인 적용
                        </span>
                      ) : null}
                    </div>

                    <h2 className="mt-2 text-[18px] font-bold text-[#191F28]">{sub.productName}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#4E5968] tabular-nums">
                      <span className="font-semibold text-[#191F28]">
                        {sub.cycleDays === 60
                          ? `회당 ${sub.monthlyPrice.toLocaleString()}원 (월 환산 ${mrrAmount.toLocaleString()}원)`
                          : `월 ${sub.monthlyPrice.toLocaleString()}원`}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-[#8B95A1]" />
                        다음 결제일 {sub.nextBillingDate}
                      </span>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    {sub.status === 'active' ? (
                      <>
                        <div className="inline-flex rounded-full border border-[#E5E8EB] bg-[#F7F8F9] p-1">
                          {([30, 60] as SubscriptionCycleDays[]).map((days) => (
                            <button
                              key={days}
                              type="button"
                              onClick={() => updateSubscriptionCycle(sub.id, days)}
                              className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                                sub.cycleDays === days
                                  ? 'bg-white text-[#191F28] shadow-xs'
                                  : 'text-[#6B7684] hover:text-[#191F28]'
                              }`}
                            >
                              {days}일 주기
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDirectPause(sub)}
                          className="rounded-full border border-[#E5E8EB] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#333D4B] transition-colors hover:border-[#14532D] hover:text-[#14532D]"
                        >
                          1개월 일시정지
                        </button>
                        <button
                          type="button"
                          onClick={() => openCancelModal(sub)}
                          className="rounded-full border border-[#E5E8EB] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#6B7684] transition-colors hover:border-[#FCA5A5] hover:text-[#E11D48]"
                        >
                          구독 해지
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => reactivateSubscription(sub.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#191F28] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#333D4B]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> 구독 다시 시작
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent Demo Orders */}
        {orders.length > 0 ? (
          <div className="mt-12">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#191F28]">
              최근 주문 내역
            </h2>
            <div className="mt-4 space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E8EB] bg-white px-5 py-4 text-[14px]"
                >
                  <div>
                    <span className="font-mono text-[12px] text-[#8B95A1]">{order.id}</span>
                    <p className="font-semibold text-[#191F28]">
                      {order.items.map((i) => i.productName).join(', ')}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-[#191F28]">
                      {order.totalAmount.toLocaleString()}원
                    </p>
                    {order.couponCode ? (
                      <p className="text-[12px] text-[#14532D]">쿠폰 {order.couponCode} 적용</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Churn Defense Modal */}
      {modalSub ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[480px] rounded-3xl bg-white p-7 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[12px] font-semibold text-[#14532D]">
                  {modalStep === 'reason' ? '구독 해지 사유 확인' : '맞춤 유지 혜택 제안'}
                </p>
                <h3 className="mt-1 text-[21px] font-bold tracking-[-0.025em] text-[#191F28]">
                  {modalStep === 'reason'
                    ? `${modalSub.productName}을(를)\n해지하시는 이유가 있나요?`
                    : currentOffer?.headline}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalSub(null)}
                aria-label="모달 닫기"
                className="rounded-full p-1.5 text-[#8B95A1] hover:bg-[#F5F6F7] hover:text-[#191F28]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalStep === 'reason' ? (
              <div className="mt-6 space-y-2.5">
                {CANCEL_REASONS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => handleSelectReason(item.value)}
                    className="w-full rounded-2xl border border-[#E5E8EB] bg-white p-4 text-left transition-all hover:border-[#14532D] hover:bg-[#EDF7F0]/35"
                  >
                    <p className="text-[15px] font-bold text-[#191F28]">{item.label}</p>
                    <p className="mt-0.5 text-[12px] text-[#6B7684]">{item.sub}</p>
                  </button>
                ))}
              </div>
            ) : currentOffer ? (
              <div className="mt-6">
                <div className="rounded-2xl border border-[#D8E8DD] bg-[#EDF7F0]/65 p-5">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#14532D]">
                    {currentOffer.offerType === 'pause_1m' ? (
                      <PauseCircle className="h-4 w-4" />
                    ) : (
                      <ShieldAlert className="h-4 w-4" />
                    )}
                    <span>
                      {currentOffer.offerType === 'pause_1m'
                        ? '구독 유지 혜택 · 1개월 일시정지'
                        : '구독 유지 혜택 · 다음 달 20% 추가 할인'}
                    </span>
                  </div>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#333D4B]">
                    {currentOffer.description}
                  </p>
                </div>

                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    onClick={handleAcceptOffer}
                    className="w-full rounded-full bg-[#14532D] py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#0F3F22]"
                  >
                    {currentOffer.ctaLabel}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmCancel}
                    className="w-full rounded-full py-3 text-[13px] font-semibold text-[#6B7684] hover:bg-[#F5F6F7] hover:text-[#E11D48]"
                  >
                    혜택 포기하고 구독 해지하기
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

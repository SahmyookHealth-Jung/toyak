'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, ShoppingBag, RotateCcw } from 'lucide-react';
import { HEALTH_TAG_LABELS, type HealthTag } from '@/lib/types';
import {
  QUIZ_STEPS,
  getQuizRecommendation,
  type QuizBudgetId,
  type QuizLifestyleId,
} from '@/lib/data/products';
import {
  getDemoUserContext,
  trackEvent,
  updateUserHealthTags,
} from '@/lib/analytics/tracker';
import { triggerCrmScenario } from '@/lib/crm/engine';
import { useStore } from '@/components/StoreProvider';
import { ProductVisual } from '@/components/ProductVisual';

function QuizContent({ entryPoint }: { entryPoint: string }) {
  const { addToCart } = useStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [concerns, setConcerns] = useState<HealthTag[]>([]);
  const [lifestyle, setLifestyle] = useState<QuizLifestyleId[]>([]);
  const [budget, setBudget] = useState<QuizBudgetId>('standard');
  const [bundleAdded, setBundleAdded] = useState(false);

  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void trackEvent('quiz_started', { entry_point: entryPoint });
  }, [entryPoint]);

  const step1 = QUIZ_STEPS[0];
  const step2 = QUIZ_STEPS[1];
  const step3 = QUIZ_STEPS[2];

  const toggleConcern = (tag: HealthTag) => {
    setConcerns((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const toggleLifestyle = (id: QuizLifestyleId) => {
    setLifestyle((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const recommendation = useMemo(
    () => getQuizRecommendation({ concerns, lifestyle, budget }),
    [concerns, lifestyle, budget],
  );

  const handleNext = () => {
    if (step === 1) {
      if (concerns.length === 0) return;
      void trackEvent('quiz_step_completed', {
        step_number: 1,
        selected_values: concerns,
      });
      setStep(2);
    } else if (step === 2) {
      void trackEvent('quiz_step_completed', {
        step_number: 2,
        selected_values: lifestyle.length > 0 ? lifestyle : ['none'],
      });
      setStep(3);
    } else if (step === 3) {
      void trackEvent('quiz_step_completed', {
        step_number: 3,
        selected_values: [budget],
      });

      const updatedCtx = updateUserHealthTags(recommendation.healthTags);
      void trackEvent('quiz_completed', {
        health_tags: recommendation.healthTags,
        recommended_count: recommendation.items.length,
      });

      void triggerCrmScenario('camp_quiz_nudge', updatedCtx ?? getDemoUserContext(), {
        healthTags: recommendation.healthTags,
      });
      setStep(4);
    }
  };

  const handleAddBundle = () => {
    recommendation.items.forEach(({ product }) => {
      addToCart(product.id, 'subscription', 30, 1);
    });
    setBundleAdded(true);
  };

  const handleReset = () => {
    setStep(1);
    setConcerns([]);
    setLifestyle([]);
    setBudget('standard');
    setBundleAdded(false);
    void trackEvent('quiz_started', { entry_point: 'restart' });
  };

  return (
    <div className="min-h-[calc(100vh-140px)] bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-[640px] px-5 sm:px-6">
        {step < 4 ? (
          <div className="mb-10">
            <div className="flex items-center justify-between text-[13px] font-medium text-[#6B7684]">
              <span>30초 건강 설문</span>
              <span className="tabular-nums font-semibold text-[#191F28]">{step} / 3</span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF0F2]">
              <div
                className="h-full rounded-full bg-[#14532D] transition-all duration-300"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>
          </div>
        ) : null}

        {/* Step 1: Concerns */}
        {step === 1 && step1.key === 'concerns' ? (
          <div>
            <h1 className="text-[26px] font-bold leading-[1.3] tracking-[-0.03em] text-[#191F28] sm:text-[32px]">
              {step1.title}
            </h1>
            <p className="mt-2.5 text-[15px] text-[#6B7684]">{step1.helper}</p>

            <div className="mt-8 space-y-3">
              {step1.options.map((opt) => {
                const selected = concerns.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleConcern(opt.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border p-5 text-left transition-all active:scale-[0.99] ${
                      selected
                        ? 'border-[#14532D] bg-[#EDF7F0]/55'
                        : 'border-[#E5E8EB] bg-white hover:border-[#CFD5DC]'
                    }`}
                  >
                    <div>
                      <p className="text-[16px] font-bold text-[#191F28]">{opt.label}</p>
                      <p className="mt-1 text-[13px] text-[#4E5968]">{opt.description}</p>
                    </div>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        selected
                          ? 'border-[#14532D] bg-[#14532D] text-white'
                          : 'border-[#D1D6DB] bg-white'
                      }`}
                    >
                      {selected ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex justify-end">
              <button
                type="button"
                disabled={concerns.length === 0}
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-full bg-[#14532D] px-7 py-3.5 text-[15px] font-semibold text-white transition-all hover:bg-[#0F3F22] disabled:cursor-not-allowed disabled:bg-[#D1D6DB]"
              >
                다음으로
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Step 2: Lifestyle */}
        {step === 2 && step2.key === 'lifestyle' ? (
          <div>
            <h1 className="text-[26px] font-bold leading-[1.3] tracking-[-0.03em] text-[#191F28] sm:text-[32px]">
              {step2.title}
            </h1>
            <p className="mt-2.5 text-[15px] text-[#6B7684]">{step2.helper}</p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {step2.options.map((opt) => {
                const selected = lifestyle.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleLifestyle(opt.id)}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all active:scale-[0.99] ${
                      selected
                        ? 'border-[#14532D] bg-[#EDF7F0]/55'
                        : 'border-[#E5E8EB] bg-white hover:border-[#CFD5DC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[15px] font-bold text-[#191F28]">{opt.label}</span>
                      <Check
                        className={`h-4 w-4 shrink-0 text-[#14532D] ${
                          selected ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    </div>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-[#6B7684]">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[14px] font-semibold text-[#4E5968] hover:bg-[#F5F6F7]"
              >
                <ArrowLeft className="h-4 w-4" /> 이전
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-full bg-[#14532D] px-7 py-3.5 text-[15px] font-semibold text-white transition-all hover:bg-[#0F3F22]"
              >
                다음으로
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Step 3: Budget */}
        {step === 3 && step3.key === 'budget' ? (
          <div>
            <h1 className="text-[26px] font-bold leading-[1.3] tracking-[-0.03em] text-[#191F28] sm:text-[32px]">
              {step3.title}
            </h1>
            <p className="mt-2.5 text-[15px] text-[#6B7684]">{step3.helper}</p>

            <div className="mt-8 space-y-3">
              {step3.options.map((opt) => {
                const selected = budget === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBudget(opt.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border p-5 text-left transition-all ${
                      selected
                        ? 'border-[#14532D] bg-[#EDF7F0]/55'
                        : 'border-[#E5E8EB] bg-white hover:border-[#CFD5DC]'
                    }`}
                  >
                    <div>
                      <p className="text-[16px] font-bold text-[#191F28]">{opt.label}</p>
                      <p className="mt-1 text-[13px] text-[#4E5968]">{opt.description}</p>
                    </div>
                    <span
                      className={`h-5 w-5 rounded-full border-2 ${
                        selected ? 'border-[#14532D] bg-[#14532D]' : 'border-[#D1D6DB]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[14px] font-semibold text-[#4E5968] hover:bg-[#F5F6F7]"
              >
                <ArrowLeft className="h-4 w-4" /> 이전
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-full bg-[#14532D] px-7 py-3.5 text-[15px] font-semibold text-white transition-all hover:bg-[#0F3F22]"
              >
                맞춤 추천 결과 보기
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Step 4: Personalized Recommendation */}
        {step === 4 ? (
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF7F0] px-3 py-1 text-[12px] font-semibold text-[#14532D]">
              설문 완료 · 월 예산 {recommendation.budgetLimit.toLocaleString()}원 기준 설계
            </div>
            <h1 className="mt-4 text-[28px] font-bold leading-[1.25] tracking-[-0.03em] text-[#191F28] sm:text-[34px]">
              응답하신 고민과 생활습관에 맞춘
              <br />
              ToYak 전용 팩입니다.
            </h1>

            <div className="mt-4 flex flex-wrap gap-2">
              {recommendation.healthTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[#F5F6F7] px-3 py-1 text-[13px] font-medium text-[#333D4B]"
                >
                  #{HEALTH_TAG_LABELS[tag]}
                </span>
              ))}
            </div>

            <div className="mt-8 space-y-4">
              {recommendation.items.map(({ product, reasons }) => (
                <div
                  key={product.id}
                  className="rounded-2xl border border-[#E5E8EB] bg-white p-5"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <ProductVisual productId={product.id} size="sm" className="shrink-0" />
                    <div className="flex-1">
                      <p className="text-[12px] font-semibold text-[#14532D]">{product.category}</p>
                      <Link
                        href={`/products/${product.id}`}
                        className="mt-0.5 block text-[17px] font-bold text-[#191F28] hover:underline"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-1 text-[13px] text-[#4E5968]">{product.subtitle}</p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-[12px] text-[#8B95A1] line-through tabular-nums">
                        {product.oneTimePrice.toLocaleString()}원
                      </p>
                      <p className="text-[17px] font-bold text-[#191F28] tabular-nums">
                        월 {product.subscriptionPrice.toLocaleString()}원
                      </p>
                    </div>
                  </div>
                  {reasons.length > 0 ? (
                    <ul className="mt-3.5 space-y-1 border-t border-[#F0F2F5] pt-3 text-[12px] text-[#4E5968]">
                      {reasons.map((r) => (
                        <li key={r} className="flex items-start gap-1.5">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14532D]" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-2xl border border-[#E5E8EB] bg-[#F7F8F5] p-6">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-[14px] font-semibold text-[#4E5968]">
                    정기구독 15% 적용 예상 월 금액
                  </span>
                  <p className="mt-0.5 text-[12px] font-semibold text-[#14532D] tabular-nums">
                    단품 대비 월 {recommendation.monthlySavings.toLocaleString()}원 절약
                  </p>
                </div>
                <div className="text-right">
                  <span className="mr-2 text-[13px] text-[#8B95A1] line-through tabular-nums">
                    {recommendation.oneTimeTotal.toLocaleString()}원
                  </span>
                  <span className="text-[24px] font-bold tracking-[-0.02em] text-[#191F28] tabular-nums">
                    {recommendation.monthlyTotal.toLocaleString()}원
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {bundleAdded ? (
                  <Link
                    href="/cart"
                    className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#191F28] px-6 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#333D4B]"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    장바구니로 이동하기
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={handleAddBundle}
                    className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#14532D] px-6 py-3.5 text-[15px] font-semibold text-white transition-all hover:bg-[#0F3F22] active:scale-[0.99]"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    추천 팩 한 번에 구독 담기
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E8EB] bg-white px-5 py-3.5 text-[14px] font-semibold text-[#4E5968] hover:bg-[#F5F6F7]"
                >
                  <RotateCcw className="h-4 w-4" /> 다시 설문하기
                </button>
              </div>
            </div>

            {recommendation.alternatives.length > 0 ? (
              <div className="mt-6 rounded-2xl border border-[#E5E8EB] bg-white p-5">
                <p className="text-[13px] font-semibold text-[#6B7684]">
                  예산 밖이지만 함께 고려하면 좋은 성분
                </p>
                <div className="mt-3 space-y-2.5">
                  {recommendation.alternatives.slice(0, 2).map(({ product }) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#FAFBFC] px-4 py-3 text-[13px]"
                    >
                      <div>
                        <Link
                          href={`/products/${product.id}`}
                          className="font-bold text-[#191F28] hover:underline"
                        >
                          {product.name}
                        </Link>
                        <p className="text-[12px] text-[#6B7684]">{product.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => addToCart(product.id, 'subscription', 30, 1)}
                        className="shrink-0 rounded-full border border-[#E5E8EB] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#191F28] hover:bg-[#191F28] hover:text-white"
                      >
                        + 월 {product.subscriptionPrice.toLocaleString()}원
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function QuizBoundary() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const entry = searchParams.get('entry') ?? 'direct';
  return <QuizContent key={`${router.bfcacheId}:${entry}`} entryPoint={entry} />;
}

export default function QuizPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[640px] px-5 py-20 text-[14px] text-[#8B95A1]">
          설문을 준비하는 중입니다...
        </div>
      }
    >
      <QuizBoundary />
    </Suspense>
  );
}

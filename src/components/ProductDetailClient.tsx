'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Clock, ShieldCheck, Star, ShoppingBag, Info } from 'lucide-react';
import {
  HEALTH_TAG_LABELS,
  type PurchaseType,
  type SubscriptionCycleDays,
} from '@/lib/types';
import {
  HEALTH_FOOD_DISCLAIMER,
  SAMPLE_REVIEW_NOTICE,
  type ProductDetail,
} from '@/lib/data/products';
import { trackEvent } from '@/lib/analytics/tracker';
import { useStore } from '@/components/StoreProvider';
import { ProductVisual } from '@/components/ProductVisual';

export function ProductDetailClient({ product }: { product: ProductDetail }) {
  const { addToCart } = useStore();
  const [purchaseType, setPurchaseType] = useState<PurchaseType>('subscription');
  const [cycleDays, setCycleDays] = useState<SubscriptionCycleDays>(30);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    void trackEvent('view_item', {
      item_id: product.id,
      item_name: product.name,
      category: product.category,
      price: product.subscriptionPrice,
    });
  }, [product]);

  const handleSelectPurchaseType = (nextType: PurchaseType) => {
    if (nextType === purchaseType) return;
    setPurchaseType(nextType);
    setAddedFeedback(false);
    void trackEvent('select_purchase_type', {
      item_id: product.id,
      purchase_type: nextType,
      ...(nextType === 'subscription' ? { cycle_days: cycleDays } : {}),
    });
  };

  const handleSelectCycle = (days: SubscriptionCycleDays) => {
    if (days === cycleDays) return;
    setCycleDays(days);
    setAddedFeedback(false);
    void trackEvent('select_purchase_type', {
      item_id: product.id,
      purchase_type: 'subscription',
      cycle_days: days,
    });
  };

  const handleAddToCart = () => {
    addToCart(product.id, purchaseType, cycleDays, 1);
    setAddedFeedback(true);
  };

  const activePrice =
    purchaseType === 'subscription' ? product.subscriptionPrice : product.oneTimePrice;

  return (
    <div className="bg-white py-10 sm:py-16">
      <div className="mx-auto max-w-[1080px] px-5 sm:px-6">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#6B7684] hover:text-[#191F28]"
        >
          <ArrowLeft className="h-4 w-4" /> 전체 스토어
        </Link>

        <div className="mt-8 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <ProductVisual productId={product.id} size="lg" />

            {/* Intake Guide Card */}
            <div className="mt-4 rounded-2xl border border-[#E5E8EB] bg-[#FAFBFC] p-5">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#191F28]">
                <Clock className="h-4 w-4 text-[#14532D]" />
                권장 섭취 가이드 ({product.intake.daysPerPack}일분)
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
                <div className="rounded-xl bg-white p-3 ring-1 ring-[#EEF0F2]">
                  <p className="text-[11px] font-medium text-[#8B95A1]">1일 섭취량</p>
                  <p className="mt-0.5 font-semibold text-[#191F28]">{product.intake.dosage}</p>
                </div>
                <div className="rounded-xl bg-white p-3 ring-1 ring-[#EEF0F2]">
                  <p className="text-[11px] font-medium text-[#8B95A1]">권장 시점</p>
                  <p className="mt-0.5 font-semibold text-[#191F28]">{product.intake.timing}</p>
                </div>
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-[#4E5968]">{product.intake.tip}</p>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#F5F6F7] px-3 py-1 text-[12px] font-semibold text-[#4E5968]">
                {product.category}
              </span>
              {product.healthTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[#EDF7F0] px-2.5 py-1 text-[12px] font-medium text-[#14532D]"
                >
                  #{HEALTH_TAG_LABELS[tag]}
                </span>
              ))}
            </div>

            <h1 className="mt-4 text-[30px] font-bold tracking-[-0.03em] text-[#191F28] sm:text-[36px]">
              {product.name}
            </h1>
            <p className="mt-2 text-[16px] text-[#4E5968]">{product.subtitle}</p>

            <div className="mt-4 flex items-center gap-1.5 text-[14px] text-[#4E5968] tabular-nums">
              <Star className="h-4 w-4 fill-[#191F28] text-[#191F28]" />
              <span className="font-bold text-[#191F28]">{product.rating.toFixed(1)}</span>
              <span>리뷰 {product.reviewCount}건</span>
            </div>

            <p className="mt-6 text-[15px] leading-[1.7] text-[#333D4B]">{product.description}</p>

            {/* Recommend Reasons */}
            <div className="mt-6 rounded-2xl border border-[#F0F2F5] bg-[#FAFBFC] p-4">
              <p className="text-[12px] font-bold text-[#14532D]">이런 분께 추천해요</p>
              <ul className="mt-2 space-y-1.5 text-[13px] text-[#333D4B]">
                {product.recommendReasons.map((reason) => (
                  <li key={reason} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14532D]" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Purchase type & cycle selector as sibling interactive elements */}
            <div className="mt-7 space-y-3">
              <div
                className={`overflow-hidden rounded-2xl border transition-all ${
                  purchaseType === 'subscription'
                    ? 'border-[#14532D] bg-[#EDF7F0]/45'
                    : 'border-[#E5E8EB] bg-white hover:border-[#CFD5DC]'
                }`}
              >
                <button
                  type="button"
                  aria-pressed={purchaseType === 'subscription'}
                  onClick={() => handleSelectPurchaseType('subscription')}
                  className="flex w-full cursor-pointer items-start justify-between p-5 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        purchaseType === 'subscription'
                          ? 'border-[#14532D] bg-[#14532D]'
                          : 'border-[#D1D6DB]'
                      }`}
                    >
                      {purchaseType === 'subscription' ? (
                        <span className="h-2 w-2 rounded-full bg-white" />
                      ) : null}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[16px] font-bold text-[#191F28]">정기구독</span>
                        <span className="rounded-full bg-[#14532D] px-2 py-0.5 text-[11px] font-semibold text-white">
                          15% 할인 · 무료배송
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] text-[#4E5968]">
                        언제든 1클릭 일시정지 및 해지 가능
                      </p>
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="text-[12px] text-[#8B95A1] line-through">
                      {product.oneTimePrice.toLocaleString()}원
                    </p>
                    <p className="text-[19px] font-bold text-[#191F28]">
                      {product.subscriptionPrice.toLocaleString()}원
                    </p>
                  </div>
                </button>

                {purchaseType === 'subscription' ? (
                  <div className="flex items-center gap-2 border-t border-[#D8E8DD] px-5 py-3.5">
                    <span className="text-[12px] font-semibold text-[#4E5968]">배송 주기</span>
                    {([30, 60] as SubscriptionCycleDays[]).map((days) => (
                      <button
                        key={days}
                        type="button"
                        aria-pressed={cycleDays === days}
                        onClick={() => handleSelectCycle(days)}
                        className={`rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors ${
                          cycleDays === days
                            ? 'bg-[#191F28] text-white'
                            : 'bg-white text-[#4E5968] ring-1 ring-[#E5E8EB] hover:text-[#191F28]'
                        }`}
                      >
                        {days}일마다
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                aria-pressed={purchaseType === 'one_time'}
                onClick={() => handleSelectPurchaseType('one_time')}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border p-5 text-left transition-all ${
                  purchaseType === 'one_time'
                    ? 'border-[#191F28] bg-[#F9FAFB]'
                    : 'border-[#E5E8EB] bg-white hover:border-[#CFD5DC]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                      purchaseType === 'one_time'
                        ? 'border-[#191F28] bg-[#191F28]'
                        : 'border-[#D1D6DB]'
                    }`}
                  >
                    {purchaseType === 'one_time' ? (
                      <span className="h-2 w-2 rounded-full bg-white" />
                    ) : null}
                  </span>
                  <div>
                    <span className="text-[16px] font-bold text-[#191F28]">1회 단품 구매</span>
                    <p className="text-[13px] text-[#6B7684]">배송비 3,000원 (5만 원 이상 무료)</p>
                  </div>
                </div>
                <p className="text-[18px] font-bold text-[#191F28] tabular-nums">
                  {product.oneTimePrice.toLocaleString()}원
                </p>
              </button>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleAddToCart}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#14532D] px-7 py-4 text-[15px] font-semibold text-white transition-all hover:bg-[#0F3F22] active:scale-[0.99]"
              >
                <ShoppingBag className="h-4 w-4" />
                {activePrice.toLocaleString()}원 · 장바구니 담기
              </button>
              {addedFeedback ? (
                <Link
                  href="/cart"
                  className="flex items-center justify-center gap-1.5 rounded-full bg-[#191F28] px-6 py-4 text-[15px] font-semibold text-white"
                >
                  <Check className="h-4 w-4" /> 장바구니 보기
                </Link>
              ) : null}
            </div>

            <div className="mt-5 flex items-center gap-2 text-[13px] text-[#6B7684]">
              <ShieldCheck className="h-4 w-4 text-[#14532D]" />
              <span>GMP 인증 제조시설 생산 · 불필요한 부형제 배제</span>
            </div>
          </div>
        </div>

        {/* Ingredients + Cautions + Real Product Reviews */}
        <div className="mt-20 grid gap-10 border-t border-[#E5E8EB] pt-14 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-5">
            <div>
              <p className="text-[13px] font-semibold text-[#14532D]">Key Ingredients</p>
              <h2 className="mt-1.5 text-[24px] font-bold tracking-[-0.025em] text-[#191F28]">
                핵심 배합 성분
              </h2>
              <div className="mt-5 space-y-2.5">
                {product.keyIngredients.map((ing) => (
                  <div
                    key={ing}
                    className="flex items-center justify-between rounded-xl border border-[#E5E8EB] bg-[#FAFBFC] px-4 py-3.5 text-[14px] font-medium text-[#191F28]"
                  >
                    <span>{ing}</span>
                    <span className="text-[12px] font-semibold text-[#14532D]">기능성 원료</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[13px] font-bold text-[#333D4B]">섭취 시 주의사항</p>
              <ul className="mt-2.5 space-y-1.5 text-[13px] leading-relaxed text-[#6B7684]">
                {product.cautions.map((c) => (
                  <li key={c}>• {c}</li>
                ))}
              </ul>
              <p className="mt-4 flex items-start gap-1.5 rounded-xl bg-[#F5F6F7] p-3.5 text-[11px] leading-relaxed text-[#6B7684]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B95A1]" />
                <span>{HEALTH_FOOD_DISCLAIMER}</span>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-[#14532D]">Customer Reviews</p>
                <h2 className="mt-1.5 text-[24px] font-bold tracking-[-0.025em] text-[#191F28]">
                  구독 고객 후기
                </h2>
              </div>
              <p className="text-[11px] text-[#8B95A1]">{SAMPLE_REVIEW_NOTICE}</p>
            </div>

            <div className="mt-5 space-y-3.5">
              {product.reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-2xl border border-[#E5E8EB] bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#191F28]">
                        {review.author} ({review.ageGroup})
                      </span>
                      {review.isSubscriber ? (
                        <span className="rounded-full bg-[#EDF7F0] px-2 py-0.5 text-[11px] font-semibold text-[#14532D]">
                          정기구독
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 text-[12px] text-[#8B95A1] tabular-nums">
                      <span className="flex items-center gap-0.5 font-semibold text-[#191F28]">
                        <Star className="h-3.5 w-3.5 fill-[#191F28]" /> {review.rating}.0
                      </span>
                      <span>{review.date}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-[14px] font-bold text-[#191F28]">{review.title}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-[#4E5968]">{review.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Tag, Activity, ArrowRight } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { trackEvent } from '@/lib/analytics/tracker';
import type { OrderRecord } from '@/lib/types';

export default function CheckoutPage() {
  const { cart, cartTotal, completeDemoOrder } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);

  const hasSubscription = cart.some((i) => i.purchaseType === 'subscription');
  const baseShipping = hasSubscription || cartTotal >= 50000 ? 0 : 3000;
  const checkoutTrackedRef = useRef(false);

  useEffect(() => {
    if (cart.length === 0 || checkoutTrackedRef.current) return;
    checkoutTrackedRef.current = true;
    void trackEvent('begin_checkout', {
      cart_value: cartTotal,
      item_count: cart.reduce((s, i) => s + i.quantity, 0),
      has_subscription: hasSubscription,
      currency: 'KRW',
    });
  }, [cart, cartTotal, hasSubscription]);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (code === 'TOYAK10') {
      const discount = Math.round(cartTotal * 0.1);
      setAppliedCoupon('TOYAK10');
      setDiscountAmount(discount);
      setCouponMessage(`10% 할인 쿠폰(-${discount.toLocaleString()}원)이 적용되었습니다.`);
      void trackEvent('apply_coupon', { coupon_code: 'TOYAK10', discount_amount: discount });
    } else if (code === 'FREESHIP') {
      const discount = baseShipping > 0 ? baseShipping : 3000;
      setAppliedCoupon('FREESHIP');
      setDiscountAmount(discount);
      setCouponMessage(`첫 달 배송비 혜택(-${discount.toLocaleString()}원)이 적용되었습니다.`);
      void trackEvent('apply_coupon', { coupon_code: 'FREESHIP', discount_amount: discount });
    } else {
      setCouponMessage('유효하지 않은 쿠폰입니다. 데모 쿠폰: TOYAK10 또는 FREESHIP');
    }
  };

  const handleSubmitOrder = () => {
    const order = completeDemoOrder(appliedCoupon ?? undefined, discountAmount);
    setCompletedOrder(order);
  };

  if (completedOrder) {
    return (
      <div className="min-h-[calc(100vh-140px)] bg-[#F9FAFB] py-16">
        <div className="mx-auto max-w-[560px] px-5 sm:px-6">
          <div className="rounded-3xl border border-[#E5E8EB] bg-white p-8 text-center sm:p-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EDF7F0] text-[#14532D]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="mt-5 text-[26px] font-bold tracking-[-0.03em] text-[#191F28]">
              데모 주문이 완료되었습니다
            </h1>
            <p className="mt-2 text-[14px] text-[#6B7684]">
              주문번호 <span className="font-mono font-semibold text-[#191F28]">{completedOrder.id}</span> ·{' '}
              <span className="font-semibold text-[#191F28] tabular-nums">
                {completedOrder.totalAmount.toLocaleString()}원
              </span>
            </p>
            <p className="mt-4 rounded-xl bg-[#F7F8F5] px-4 py-3 text-[13px] text-[#4E5968]">
              <code className="font-mono font-semibold text-[#14532D]">purchase</code> 이벤트가
              GTM DataLayer·Amplitude·Supabase 로그에 기록되었습니다.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/admin"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#14532D] px-5 py-3.5 text-[14px] font-semibold text-white hover:bg-[#0F3F22]"
              >
                <Activity className="h-4 w-4" />
                Growth Lab에서 로그 확인
              </Link>
              <Link
                href="/my"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#E5E8EB] bg-white px-5 py-3.5 text-[14px] font-semibold text-[#191F28] hover:bg-[#F5F6F7]"
              >
                구독 관리로 이동
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-[560px] px-5 py-24 text-center">
        <p className="text-[18px] font-bold text-[#191F28]">결제할 상품이 없습니다.</p>
        <Link
          href="/products"
          className="mt-5 inline-block rounded-full bg-[#14532D] px-6 py-3 text-[14px] font-semibold text-white"
        >
          스토어로 이동
        </Link>
      </div>
    );
  }

  const finalTotal = Math.max(0, cartTotal + baseShipping - discountAmount);

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F9FAFB] py-12 sm:py-16">
      <div className="mx-auto max-w-[720px] px-5 sm:px-6">
        <p className="text-[13px] font-semibold text-[#14532D]">Checkout</p>
        <h1 className="mt-1 text-[30px] font-bold tracking-[-0.03em] text-[#191F28]">주문 / 결제</h1>

        {/* Order items */}
        <div className="mt-8 rounded-2xl border border-[#E5E8EB] bg-white p-6">
          <h2 className="text-[16px] font-bold text-[#191F28]">주문 상품 ({cart.length})</h2>
          <div className="mt-4 divide-y divide-[#F0F2F5]">
            {cart.map((item) => (
              <div
                key={`${item.productId}-${item.purchaseType}`}
                className="flex items-center justify-between py-3.5 text-[14px]"
              >
                <div>
                  <p className="font-semibold text-[#191F28]">{item.productName}</p>
                  <p className="text-[12px] text-[#6B7684]">
                    {item.purchaseType === 'subscription'
                      ? `정기구독 (${item.cycleDays}일 주기)`
                      : '단품'}{' '}
                    · {item.quantity}개
                  </p>
                </div>
                <span className="font-semibold text-[#191F28] tabular-nums">
                  {(item.unitPrice * item.quantity).toLocaleString()}원
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Coupon box */}
        <div className="mt-4 rounded-2xl border border-[#E5E8EB] bg-white p-6">
          <div className="flex items-center gap-2 text-[15px] font-bold text-[#191F28]">
            <Tag className="h-4 w-4 text-[#14532D]" />
            쿠폰 적용 (CRM A/B 테스트 코드)
          </div>
          <p className="mt-1 text-[12px] text-[#6B7684]">
            테스트 코드: <code className="font-mono font-semibold text-[#14532D]">TOYAK10</code>{' '}
            (10% 할인) / <code className="font-mono font-semibold text-[#14532D]">FREESHIP</code>{' '}
            (배송비 3,000원 할인)
          </p>
          <div className="mt-3.5 flex gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder="쿠폰 코드 입력"
              className="flex-1 rounded-xl border border-[#E5E8EB] bg-[#FAFBFC] px-4 py-2.5 text-[14px] text-[#191F28] outline-none focus:border-[#14532D] focus:bg-white"
            />
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="rounded-xl bg-[#191F28] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#333D4B]"
            >
              적용
            </button>
          </div>
          {couponMessage ? (
            <p className="mt-2.5 text-[13px] font-medium text-[#14532D]">{couponMessage}</p>
          ) : null}
        </div>

        {/* Final Summary */}
        <div className="mt-4 rounded-2xl border border-[#E5E8EB] bg-white p-6">
          <dl className="space-y-2.5 text-[14px]">
            <div className="flex justify-between text-[#4E5968]">
              <dt>상품 금액</dt>
              <dd className="tabular-nums">{cartTotal.toLocaleString()}원</dd>
            </div>
            <div className="flex justify-between text-[#4E5968]">
              <dt>배송비</dt>
              <dd className="tabular-nums">
                {baseShipping === 0 ? '무료' : `${baseShipping.toLocaleString()}원`}
              </dd>
            </div>
            {discountAmount > 0 ? (
              <div className="flex justify-between text-[#14532D]">
                <dt>쿠폰 할인 ({appliedCoupon})</dt>
                <dd className="font-semibold tabular-nums">-{discountAmount.toLocaleString()}원</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-[#F0F2F5] pt-3.5 text-[18px] font-bold text-[#191F28]">
              <dt>최종 결제 금액</dt>
              <dd className="tabular-nums">{finalTotal.toLocaleString()}원</dd>
            </div>
          </dl>

          <p className="mt-4 rounded-xl bg-[#F5F6F7] px-4 py-2.5 text-[12px] text-[#6B7684]">
            포트폴리오 데모 결제 화면입니다. 실제 카드 정보 입력이나 청구는 발생하지 않습니다.
          </p>

          <button
            type="button"
            onClick={handleSubmitOrder}
            className="mt-5 w-full rounded-full bg-[#14532D] py-4 text-[15px] font-semibold text-white transition-all hover:bg-[#0F3F22] active:scale-[0.99]"
          >
            {finalTotal.toLocaleString()}원 데모 결제 완료하기
          </button>
        </div>
      </div>
    </div>
  );
}

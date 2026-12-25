'use client';

import Link from 'next/link';
import { Minus, Plus, Trash2, ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { PRODUCTS } from '@/lib/data/products';
import { ProductVisual } from '@/components/ProductVisual';
import { getDemoUserContext } from '@/lib/analytics/tracker';
import { triggerCrmScenario } from '@/lib/crm/engine';

export default function CartPage() {
  const {
    cart,
    cartTotal,
    updateCartQuantity,
    removeFromCart,
    addToCart,
    refreshUserContext,
  } = useStore();

  const hasSubscription = cart.some((item) => item.purchaseType === 'subscription');
  const shippingFee = cart.length === 0 || hasSubscription || cartTotal >= 50000 ? 0 : 3000;
  const crossSellProducts = PRODUCTS.filter(
    (p) => !cart.some((c) => c.productId === p.id),
  ).slice(0, 2);

  const handleSimulateAbandonment = async () => {
    const ctx = getDemoUserContext();
    await triggerCrmScenario('camp_cart_ab', ctx, {
      cartValue: cartTotal,
      itemCount: cart.reduce((s, i) => s + i.quantity, 0),
    });
    refreshUserContext();
  };

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F9FAFB] py-12 sm:py-16">
      <div className="mx-auto max-w-[1080px] px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold text-[#14532D]">Cart</p>
            <h1 className="mt-1 text-[30px] font-bold tracking-[-0.03em] text-[#191F28]">
              장바구니
            </h1>
          </div>

          {cart.length > 0 ? (
            <button
              type="button"
              onClick={handleSimulateAbandonment}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D8E8DD] bg-[#EDF7F0] px-4 py-2 text-[13px] font-semibold text-[#14532D] transition-colors hover:bg-[#DCFCE7]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              장바구니 이탈 CRM (A/B 테스트) 실행
            </button>
          ) : null}
        </div>

        {cart.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-[#E5E8EB] bg-white px-6 py-20 text-center">
            <p className="text-[18px] font-bold text-[#191F28]">장바구니가 비어 있습니다.</p>
            <p className="mt-2 text-[14px] text-[#6B7684]">
              30초 건강 설문으로 나에게 맞는 영양제 조합을 먼저 확인해 보세요.
            </p>
            <div className="mt-7 flex justify-center gap-3">
              <Link
                href="/quiz"
                className="rounded-full bg-[#14532D] px-6 py-3 text-[14px] font-semibold text-white hover:bg-[#0F3F22]"
              >
                30초 건강 설문하기
              </Link>
              <Link
                href="/products"
                className="rounded-full border border-[#E5E8EB] bg-white px-6 py-3 text-[14px] font-semibold text-[#333D4B] hover:bg-[#F5F6F7]"
              >
                스토어 둘러보기
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            {/* Cart items */}
            <div className="space-y-4 lg:col-span-8">
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.purchaseType}`}
                  className="flex flex-col gap-4 rounded-2xl border border-[#E5E8EB] bg-white p-5 sm:flex-row sm:items-center"
                >
                  <ProductVisual productId={item.productId} size="sm" className="shrink-0" />

                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.purchaseType === 'subscription'
                            ? 'bg-[#EDF7F0] text-[#14532D]'
                            : 'bg-[#F5F6F7] text-[#4E5968]'
                        }`}
                      >
                        {item.purchaseType === 'subscription'
                          ? `정기구독 · ${item.cycleDays}일 주기`
                          : '1회 단품'}
                      </span>
                    </div>
                    <Link
                      href={`/products/${item.productId}`}
                      className="mt-1.5 block text-[16px] font-bold text-[#191F28] hover:underline"
                    >
                      {item.productName}
                    </Link>
                    <p className="mt-1 text-[14px] font-semibold text-[#333D4B] tabular-nums">
                      {(item.unitPrice * item.quantity).toLocaleString()}원
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="inline-flex items-center rounded-full border border-[#E5E8EB] bg-[#FAFBFC]">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.purchaseType, -1)}
                        aria-label="수량 감소"
                        className="p-2 text-[#4E5968] hover:text-[#191F28]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-7 text-center text-[13px] font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.purchaseType, 1)}
                        aria-label="수량 증가"
                        className="p-2 text-[#4E5968] hover:text-[#191F28]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId, item.purchaseType)}
                      aria-label="삭제"
                      className="rounded-full p-2 text-[#8B95A1] hover:bg-[#F5F6F7] hover:text-[#E11D48]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Cross-sell strip */}
              {crossSellProducts.length > 0 ? (
                <div className="rounded-2xl border border-[#E5E8EB] bg-white p-5">
                  <p className="text-[13px] font-semibold text-[#14532D]">함께 구독하면 좋은 성분</p>
                  <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                    {crossSellProducts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#F0F2F5] bg-[#FAFBFC] p-3.5"
                      >
                        <div>
                          <p className="text-[14px] font-bold text-[#191F28]">{p.name}</p>
                          <p className="text-[12px] text-[#6B7684] tabular-nums">
                            월 {p.subscriptionPrice.toLocaleString()}원
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(p.id, 'subscription', 30, 1)}
                          className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-[#191F28] ring-1 ring-[#E5E8EB] hover:bg-[#191F28] hover:text-white"
                        >
                          + 추가
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Order summary */}
            <div className="lg:col-span-4">
              <div className="sticky top-24 rounded-2xl border border-[#E5E8EB] bg-white p-6">
                <h2 className="text-[17px] font-bold text-[#191F28]">결제 예정 금액</h2>
                <dl className="mt-5 space-y-3 text-[14px]">
                  <div className="flex justify-between text-[#4E5968]">
                    <dt>상품 금액</dt>
                    <dd className="font-semibold text-[#191F28] tabular-nums">
                      {cartTotal.toLocaleString()}원
                    </dd>
                  </div>
                  <div className="flex justify-between text-[#4E5968]">
                    <dt>배송비</dt>
                    <dd className="font-semibold text-[#191F28] tabular-nums">
                      {shippingFee === 0 ? '무료' : `${shippingFee.toLocaleString()}원`}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#F0F2F5] pt-4 text-[16px] font-bold text-[#191F28]">
                    <dt>총 결제 금액</dt>
                    <dd className="tabular-nums">{(cartTotal + shippingFee).toLocaleString()}원</dd>
                  </div>
                </dl>

                <Link
                  href="/checkout"
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#14532D] px-6 py-3.5 text-[15px] font-semibold text-white transition-all hover:bg-[#0F3F22]"
                >
                  주문서 작성하기
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

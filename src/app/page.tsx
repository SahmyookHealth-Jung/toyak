'use client';

import Link from 'next/link';
import { ArrowRight, Check, RefreshCw, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { PRODUCTS } from '@/lib/data/products';
import { HEALTH_TAG_LABELS, type HealthTag } from '@/lib/types';
import { ProductCard } from '@/components/ProductCard';
import { ProductVisual } from '@/components/ProductVisual';

const HEALTH_TAGS: HealthTag[] = ['fatigue', 'eye', 'gut', 'sleep', 'immunity'];

const VALUE_PILLARS = [
  {
    icon: RefreshCw,
    title: '정기구독 15% 상시 할인',
    description: '단품 대비 매 회차 15% 할인과 무료 배송 혜택으로 부담 없이 꾸준히 섭취하세요.',
  },
  {
    icon: SlidersHorizontal,
    title: '30일·60일 자유로운 주기 변경',
    description: '영양제가 남았을 때는 클릭 한 번으로 다음 배송을 미루거나 주기를 조절할 수 있습니다.',
  },
  {
    icon: ShieldCheck,
    title: '위약금 없는 일시정지·해지',
    description: '약정 없이 마이페이지에서 언제든 한 달 쉬어가거나 즉시 해지할 수 있습니다.',
  },
];

export default function HomePage() {
  return (
    <div className="bg-white">
      {/* Hero Section — Apple/Toss generous whitespace */}
      <section className="mx-auto max-w-[1080px] px-5 pt-16 pb-20 sm:px-6 sm:pt-24 sm:pb-28">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center rounded-full bg-[#EDF7F0] px-3 py-1 text-[12px] font-semibold tracking-tight text-[#14532D]">
              맞춤형 건강기능식품 정기구독
            </span>

            <h1 className="mt-5 text-[36px] font-bold leading-[1.15] tracking-[-0.035em] text-[#191F28] sm:text-[52px]">
              내 몸에 필요한 성분만,
              <br />
              30초 설문으로 간편하게.
            </h1>

            <p className="mt-6 max-w-[480px] text-[16px] leading-[1.65] text-[#4E5968] sm:text-[18px]">
              불필요한 중복 섭취는 줄이고, 지금 겪는 피로·수면·눈 건강 고민에 맞춘 핵심 영양제만
              간결하게 설계해 매달 보내드립니다.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/quiz?entry=hero"
                className="inline-flex items-center gap-2 rounded-full bg-[#14532D] px-7 py-3.5 text-[15px] font-semibold text-white transition-all hover:bg-[#0F3F22] active:scale-[0.98]"
              >
                30초 건강 설문 시작
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E8EB] bg-white px-6 py-3.5 text-[15px] font-semibold text-[#333D4B] transition-colors hover:bg-[#F5F6F7]"
              >
                전체 스토어 보기
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[#6B7684]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#14532D]" /> 식약처 기능성 원료 기준
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#14532D]" /> 정기구독 시 15% 할인
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#14532D]" /> 언제든 1클릭 일시정지
              </span>
            </div>
          </div>

          {/* Studio Visual Showcase */}
          <div className="lg:col-span-5">
            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-3.5">
                <ProductVisual productId="prod_b_complex" />
                <div className="rounded-2xl border border-[#E5E8EB] bg-[#F9FAFB] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A1]">
                    Formula 01
                  </p>
                  <p className="mt-1 text-[14px] font-bold text-[#191F28]">
                    활성형 비타민 B 콤플렉스
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#6B7684]">월 28,900원 · 무료배송</p>
                </div>
              </div>
              <div className="space-y-3.5 pt-7">
                <div className="rounded-2xl border border-[#E5E8EB] bg-[#EDF7F0]/60 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
                    Personalized
                  </p>
                  <p className="mt-1 text-[14px] font-bold text-[#191F28]">
                    고민 태그별 맞춤 조합
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#4E5968]">설문 기반 성분 매칭</p>
                </div>
                <ProductVisual productId="prod_magnesium_sleep" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Health Tag Quick Navigation */}
      <section className="border-y border-[#F0F2F5] bg-[#FAFBFC]">
        <div className="mx-auto max-w-[1080px] px-5 py-10 sm:px-6">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-[13px] font-semibold text-[#14532D]">고민별 탐색</p>
              <h2 className="mt-1 text-[22px] font-bold tracking-[-0.025em] text-[#191F28]">
                요즘 가장 신경 쓰이는 건강 고민이 있나요?
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {HEALTH_TAGS.map((tag) => (
                <Link
                  key={tag}
                  href={`/products?tag=${tag}`}
                  className="rounded-full border border-[#E5E8EB] bg-white px-4 py-2 text-[14px] font-medium text-[#333D4B] transition-all hover:border-[#14532D] hover:text-[#14532D]"
                >
                  {HEALTH_TAG_LABELS[tag]}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Best Products Section */}
      <section className="mx-auto max-w-[1080px] px-5 py-20 sm:px-6 sm:py-24">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold text-[#14532D]">ToYak Formulations</p>
            <h2 className="mt-1.5 text-[28px] font-bold tracking-[-0.03em] text-[#191F28] sm:text-[32px]">
              가장 많이 구독하는 핵심 영양제
            </h2>
          </div>
          <Link
            href="/products"
            className="hidden items-center gap-1 text-[14px] font-semibold text-[#4E5968] hover:text-[#191F28] sm:inline-flex"
          >
            전체 6종 보기
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Subscription Benefits — Clean Ritual/Apple Band */}
      <section className="bg-[#F7F8F5]">
        <div className="mx-auto max-w-[1080px] px-5 py-20 sm:px-6 sm:py-24">
          <div className="max-w-xl">
            <p className="text-[13px] font-semibold text-[#14532D]">Flexible Subscription</p>
            <h2 className="mt-2 text-[28px] font-bold leading-[1.25] tracking-[-0.03em] text-[#191F28] sm:text-[34px]">
              구독은 가볍게 시작하고,
              <br />
              내 생활 리듬에 맞춰 조절하세요.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {VALUE_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#E5E8EB] bg-white p-7"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF7F0] text-[#14532D]">
                    <Icon className="h-5 w-5" strokeWidth={1.9} />
                  </div>
                  <h3 className="mt-5 text-[18px] font-bold tracking-[-0.02em] text-[#191F28]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-[14px] leading-relaxed text-[#4E5968]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

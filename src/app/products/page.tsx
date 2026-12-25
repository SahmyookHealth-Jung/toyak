'use client';

import { Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PRODUCTS } from '@/lib/data/products';
import { HEALTH_TAG_LABELS, type HealthTag } from '@/lib/types';
import { ProductCard } from '@/components/ProductCard';

const FILTER_TAGS: Array<'all' | HealthTag> = ['all', 'fatigue', 'eye', 'gut', 'sleep', 'immunity'];

function ProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTag = searchParams.get('tag') as HealthTag | null;
  const activeTag: 'all' | HealthTag =
    rawTag && FILTER_TAGS.includes(rawTag) ? rawTag : 'all';

  const filtered = useMemo(() => {
    if (activeTag === 'all') return PRODUCTS;
    return PRODUCTS.filter((p) => p.healthTags.includes(activeTag));
  }, [activeTag]);

  const handleSelectTag = (tag: 'all' | HealthTag) => {
    const nextHref = tag === 'all' ? '/products' : `/products?tag=${tag}`;
    router.replace(nextHref, { scroll: false });
  };

  return (
    <div className="bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-[1080px] px-5 sm:px-6">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[13px] font-semibold text-[#14532D]">Store</p>
            <h1 className="mt-1.5 text-[32px] font-bold tracking-[-0.03em] text-[#191F28]">
              전체 영양제 라인업
            </h1>
            <p className="mt-2 text-[15px] text-[#4E5968]">
              모든 제품은 단품 구매와 15% 할인 정기구독 중 자유롭게 선택할 수 있습니다.
            </p>
          </div>
          <Link
            href="/quiz?entry=store"
            className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#EDF7F0] px-4 py-2 text-[13px] font-semibold text-[#14532D] hover:bg-[#DCFCE7] sm:self-auto"
          >
            무엇을 고를지 고민된다면? 30초 설문
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Minimal filter pills */}
        <div className="mt-9 flex flex-wrap gap-2">
          {FILTER_TAGS.map((tag) => {
            const active = activeTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => handleSelectTag(tag)}
                className={`rounded-full px-4 py-2 text-[14px] font-medium transition-all ${
                  active
                    ? 'bg-[#191F28] text-white'
                    : 'border border-[#E5E8EB] bg-white text-[#4E5968] hover:border-[#CFD5DC] hover:text-[#191F28]'
                }`}
              >
                {tag === 'all' ? '전체' : HEALTH_TAG_LABELS[tag]}
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1080px] px-5 py-20 text-[14px] text-[#8B95A1]">
          상품 목록을 불러오는 중입니다...
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}

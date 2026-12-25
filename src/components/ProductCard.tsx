'use client';

import Link from 'next/link';
import { Star } from 'lucide-react';
import type { Product } from '@/lib/types';
import { ProductVisual } from '@/components/ProductVisual';

interface ProductCardProps {
  product: Product;
  highlightTag?: string;
}

export function ProductCard({ product, highlightTag }: ProductCardProps) {
  return (
    <Link
      href={`/products/${product.id}`}
      className="group flex flex-col rounded-2xl border border-[#E5E8EB] bg-white p-4 transition-all duration-200 hover:border-[#CFD5DC] active:scale-[0.99]"
    >
      <div className="relative mb-4">
        <ProductVisual productId={product.id} />
        {product.badge ? (
          <span className="absolute top-3 left-3 rounded-full bg-[#191F28] px-2.5 py-1 text-[11px] font-semibold tracking-tight text-white">
            {product.badge}
          </span>
        ) : null}
        {highlightTag ? (
          <span className="absolute top-3 right-3 rounded-full bg-[#EDF7F0] px-2.5 py-1 text-[11px] font-semibold text-[#14532D]">
            {highlightTag}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col">
        <p className="text-[12px] font-medium text-[#6B7684]">{product.category}</p>
        <h3 className="mt-1 text-[17px] font-bold tracking-[-0.02em] text-[#191F28] group-hover:text-[#14532D] transition-colors">
          {product.name}
        </h3>
        <p className="mt-1 text-[13px] leading-relaxed text-[#4E5968]">{product.subtitle}</p>

        <div className="mt-4 flex items-center gap-1 text-[12px] text-[#6B7684] tabular-nums">
          <Star className="h-3.5 w-3.5 fill-[#191F28] text-[#191F28]" />
          <span className="font-semibold text-[#191F28]">{product.rating.toFixed(1)}</span>
          <span>({product.reviewCount})</span>
        </div>

        <div className="mt-4 flex items-baseline justify-between border-t border-[#F0F2F5] pt-3.5">
          <div>
            <span className="mr-1.5 text-[12px] font-semibold text-[#14532D]">구독 15%</span>
            <span className="text-[18px] font-bold tracking-[-0.02em] text-[#191F28] tabular-nums">
              {product.subscriptionPrice.toLocaleString()}원
            </span>
          </div>
          <span className="text-[12px] text-[#8B95A1] line-through tabular-nums">
            {product.oneTimePrice.toLocaleString()}원
          </span>
        </div>
      </div>
    </Link>
  );
}

'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingBag, Activity } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';

const NAV_ITEMS = [
  { href: '/quiz?entry=gnb', matchPath: '/quiz', label: '30초 건강 설문' },
  { href: '/products', matchPath: '/products', label: '스토어' },
  { href: '/my', matchPath: '/my', label: '구독 관리' },
];

function DesktopNavLinks() {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="주요 메뉴">
      {NAV_ITEMS.map((item) => {
        const active =
          pathname === item.matchPath || pathname.startsWith(`${item.matchPath}/`);
        return (
          <Link
            key={item.matchPath}
            href={item.href}
            className={`rounded-lg px-3 py-2 text-[14px] font-medium transition-colors ${
              active
                ? 'bg-[#F5F6F7] font-semibold text-[#191F28]'
                : 'text-[#4E5968] hover:bg-[#F5F6F7]/70 hover:text-[#191F28]'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileNavLinks() {
  const pathname = usePathname();
  return (
    <div className="flex items-center justify-around border-t border-[#F0F2F5] bg-white px-4 py-2 md:hidden">
      {NAV_ITEMS.map((item) => {
        const active =
          pathname === item.matchPath || pathname.startsWith(`${item.matchPath}/`);
        return (
          <Link
            key={item.matchPath}
            href={item.href}
            className={`rounded-lg px-3 py-1 text-[13px] font-medium ${
              active ? 'font-semibold text-[#14532D]' : 'text-[#4E5968]'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

export function Header() {
  const { cartCount, trackedEvents } = useStore();
  const warningCount = trackedEvents.reduce((acc, e) => acc + e.qaWarnings.length, 0);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E8EB]/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-[60px] max-w-[1080px] items-center justify-between px-5 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-[19px] font-bold tracking-[-0.04em] text-[#191F28]"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#14532D]" />
            ToYak
          </Link>

          <Suspense fallback={<div className="hidden h-8 w-64 md:block" />}>
            <DesktopNavLinks />
          </Suspense>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E8EB] bg-[#F7F8F9] px-3 py-1.5 text-[12px] font-semibold text-[#4E5968] transition-all hover:border-[#14532D] hover:bg-[#14532D] hover:text-white"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Growth Lab</span>
            {warningCount > 0 ? (
              <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E11D48] px-1 text-[10px] font-bold text-white tabular-nums">
                {warningCount}
              </span>
            ) : trackedEvents.length > 0 ? (
              <span className="ml-0.5 text-[11px] opacity-75 tabular-nums">
                {trackedEvents.length}
              </span>
            ) : null}
          </Link>

          <Link
            href="/cart"
            aria-label="장바구니"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[#333D4B] transition-colors hover:bg-[#F5F6F7]"
          >
            <ShoppingBag className="h-[19px] w-[19px]" strokeWidth={1.8} />
            {cartCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#14532D] px-1 text-[10px] font-bold text-white tabular-nums">
                {cartCount}
              </span>
            ) : null}
          </Link>
        </div>
      </div>

      <Suspense fallback={<div className="h-9 border-t border-[#F0F2F5] bg-white md:hidden" />}>
        <MobileNavLinks />
      </Suspense>
    </header>
  );
}

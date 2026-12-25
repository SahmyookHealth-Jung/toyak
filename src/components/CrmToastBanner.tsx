'use client';

import Link from 'next/link';
import { X, ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { trackEvent } from '@/lib/analytics/tracker';

export function CrmToastBanner() {
  const { crmMessages, dismissCrm } = useStore();
  const latest = crmMessages.find((m) => m.channel === 'in_app');

  if (!latest) return null;

  const handleClick = () => {
    void trackEvent('crm_message_clicked', {
      campaign_id: latest.campaignId,
      ab_group: latest.abGroup,
      cta_action: latest.ctaHref,
    });
  };

  return (
    <div className="border-b border-[#D8E8DD] bg-[#F2F8F4]">
      <div className="mx-auto flex max-w-[1080px] flex-wrap items-center justify-between gap-3 px-5 py-2.5 sm:px-6">
        <div className="flex items-center gap-2.5 text-[13px] text-[#191F28]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#14532D] px-2 py-0.5 text-[11px] font-semibold text-white">
            <Sparkles className="h-3 w-3" />
            CRM · Group {latest.abGroup}
          </span>
          <span className="font-semibold">{latest.title}</span>
          <span className="hidden text-[#4E5968] sm:inline">{latest.body}</span>
          {latest.couponCode ? (
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[12px] font-semibold text-[#14532D] ring-1 ring-[#D1E7D8]">
              {latest.couponCode}
            </code>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={latest.ctaHref}
            onClick={handleClick}
            className="inline-flex items-center gap-1 rounded-full bg-[#191F28] px-3 py-1 text-[12px] font-semibold text-white transition-colors hover:bg-[#333D4B]"
          >
            {latest.ctaLabel}
            <ArrowRight className="h-3 w-3" />
          </Link>
          <button
            type="button"
            onClick={() => dismissCrm(latest.id)}
            aria-label="알림 닫기"
            className="rounded-full p-1 text-[#6B7684] transition-colors hover:bg-black/5 hover:text-[#191F28]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

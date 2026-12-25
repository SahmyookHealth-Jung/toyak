import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-[#E5E8EB] bg-[#F9FAFB] text-[#6B7684]">
      <div className="mx-auto max-w-[1080px] px-5 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-[16px] font-bold tracking-[-0.03em] text-[#191F28]">
              <span className="inline-block h-2 w-2 rounded-full bg-[#14532D]" />
              ToYak
            </div>
            <p className="max-w-sm text-[13px] leading-relaxed text-[#6B7684]">
              건강 고민 데이터에 기반해 필요한 성분만 설계하는 맞춤 영양제 정기구독 서비스입니다.
              본 사이트는 마테크·CRM 실증용 포트폴리오 데모로, 실제 결제는 청구되지 않습니다.
            </p>
          </div>

          <div className="flex gap-10 text-[13px]">
            <div className="space-y-2">
              <p className="font-semibold text-[#333D4B]">서비스</p>
              <ul className="space-y-1.5">
                <li>
                  <Link href="/quiz" className="hover:text-[#191F28]">
                    30초 건강 설문
                  </Link>
                </li>
                <li>
                  <Link href="/products" className="hover:text-[#191F28]">
                    전체 스토어
                  </Link>
                </li>
                <li>
                  <Link href="/my" className="hover:text-[#191F28]">
                    구독 관리
                  </Link>
                </li>
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-[#333D4B]">MarTech &amp; CRM</p>
              <ul className="space-y-1.5">
                <li>
                  <Link href="/admin" className="hover:text-[#191F28]">
                    Growth Lab 콘솔
                  </Link>
                </li>
                <li>
                  <span className="text-[#8B95A1]">GA4 · GTM · Amplitude</span>
                </li>
                <li>
                  <span className="text-[#8B95A1]">Supabase · CRM Engine</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-[#E5E8EB] pt-6 text-[12px] text-[#8B95A1]">
          © 2026 ToYak Health Lab. Portfolio Demo built for MarTech, CRM &amp; B2B Growth.
        </div>
      </div>
    </footer>
  );
}

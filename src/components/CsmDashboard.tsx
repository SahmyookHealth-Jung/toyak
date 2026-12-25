'use client';

import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Search,
  TrendingUp,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import {
  CSM_AS_OF,
  DRIVER_LABEL,
  GRADE_LABEL,
  GRADE_ORDER,
  getCsmAccountById,
  getCsmAccounts,
  getGradeSummary,
  getRiskAccounts,
  getUpsellAccounts,
  isRenewalSoon,
  type CsmAccount,
  type HealthGrade,
} from '@/lib/csm/health';
import { CsmAccountDrawer, GRADE_BADGE_STYLE } from '@/components/CsmAccountDrawer';

type SortKey = 'score_asc' | 'score_desc' | 'mrr_desc' | 'renewal_asc';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'score_asc', label: '점수 낮은 순' },
  { value: 'score_desc', label: '점수 높은 순' },
  { value: 'mrr_desc', label: 'MRR 높은 순' },
  { value: 'renewal_asc', label: '갱신 임박 순' },
];

/** 표에 보여줄 한 줄 신호. 건강한 고객사의 상대적 최저 항목은 문제가 아니므로 '취약'으로 표시하지 않는다. */
function getSignal(account: CsmAccount): string {
  if (account.alert) return account.alert;
  if (account.upsellOffer) return account.upsellOffer;
  if (account.grade === 'healthy') return '특이 신호 없음';
  return `${DRIVER_LABEL[account.weakest]} 취약`;
}

export function CsmDashboard() {
  const allAccounts = getCsmAccounts();
  const gradeSummary = getGradeSummary();
  const riskAccounts = getRiskAccounts();
  const upsellAccounts = getUpsellAccounts();

  const [gradeFilter, setGradeFilter] = useState<'all' | HealthGrade>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('score_asc');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  // Close drawer when Next.js Activity hides this route (back/forward safety)
  useLayoutEffect(() => {
    return () => {
      setSelectedAccountId(null);
    };
  }, []);

  const totalMrr = useMemo(
    () => allAccounts.reduce((sum, account) => sum + account.mrr, 0),
    [allAccounts],
  );
  const riskRenewalSoonCount = useMemo(
    () => riskAccounts.filter((account) => isRenewalSoon(account)).length,
    [riskAccounts],
  );
  const riskTotalMrr = useMemo(
    () => riskAccounts.reduce((sum, account) => sum + account.mrr, 0),
    [riskAccounts],
  );
  const upsellTotalMrr = useMemo(
    () => upsellAccounts.reduce((sum, account) => sum + account.mrr, 0),
    [upsellAccounts],
  );

  const filteredAccounts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = allAccounts.filter((account) => {
      if (gradeFilter !== 'all' && account.grade !== gradeFilter) return false;
      if (query && !account.name.toLowerCase().includes(query)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'score_asc') return a.score - b.score || b.mrr - a.mrr;
      if (sortBy === 'score_desc') return b.score - a.score || b.mrr - a.mrr;
      if (sortBy === 'mrr_desc') return b.mrr - a.mrr || a.score - b.score;
      return a.daysToRenewal - b.daysToRenewal || b.mrr - a.mrr;
    });
  }, [allAccounts, gradeFilter, searchQuery, sortBy]);

  const selectedAccount: CsmAccount | null = selectedAccountId
    ? (getCsmAccountById(selectedAccountId) ?? null)
    : null;

  const closeDrawer = useCallback(() => setSelectedAccountId(null), [setSelectedAccountId]);

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F7F8F9] py-10 sm:py-14">
      <div className="mx-auto max-w-[1080px] px-4 sm:px-6">
        {/* 1. Header & Reference Date */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 rounded-full border border-[#E5E8EB] bg-white px-3 py-1 text-[12px] font-semibold text-[#4E5968] transition-colors hover:border-[#CFD5DC] hover:text-[#191F28]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Growth Lab
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF7F0] px-3 py-1 text-[12px] font-semibold text-[#14532D]">
                <ShieldCheck className="h-3.5 w-3.5" />
                CSM Customer Health Score
              </span>
            </div>
            <h1 className="mt-3 text-[28px] font-bold tracking-[-0.03em] text-[#191F28] sm:text-[32px]">
              B2B 고객사 건강도 대시보드
            </h1>
            <p className="mt-1.5 text-[14px] text-[#4E5968]">
              오늘 먼저 연락해야 할 위험 고객사와 확장 제안 대상을 한눈에 확인합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E8EB] bg-white px-3 py-1.5 font-mono font-semibold text-[#191F28] tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-[#6B7684]" />
              기준일 {CSM_AS_OF}
            </span>
            <span className="inline-flex items-center rounded-full border border-[#E5E8EB] bg-white px-3 py-1.5 font-medium text-[#6B7684] tabular-nums">
              가상 고객사 데이터 · 총 {allAccounts.length}곳 · MRR {totalMrr.toLocaleString()}원
            </span>
          </div>
        </div>

        {/* 2. Grade Summary (4 Cards) */}
        <section aria-label="등급별 요약" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {gradeSummary.map((item) => {
            const style = GRADE_BADGE_STYLE[item.grade];
            const isActiveFilter = gradeFilter === item.grade;
            return (
              <button
                key={item.grade}
                type="button"
                onClick={() =>
                  setGradeFilter((prev) => (prev === item.grade ? 'all' : item.grade))
                }
                aria-pressed={isActiveFilter}
                className={`flex flex-col rounded-2xl border bg-white p-5 text-left transition-all hover:border-[#CFD5DC] active:scale-[0.99] ${
                  isActiveFilter ? 'border-[#191F28] ring-1 ring-[#191F28]' : 'border-[#E5E8EB]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${style.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                    {GRADE_LABEL[item.grade]}
                  </span>
                  <span className="text-[12px] font-semibold text-[#6B7684] tabular-nums">
                    MRR {item.mrrSharePct}%
                  </span>
                </div>

                <p className="mt-3.5 text-[28px] font-bold tracking-[-0.02em] text-[#191F28] tabular-nums">
                  {item.accounts}곳
                </p>
                <p className="mt-1 text-[13px] font-medium text-[#4E5968] tabular-nums">
                  {item.mrr.toLocaleString()}원
                </p>

                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#F0F2F5]">
                  <div
                    className={`h-full rounded-full ${style.bar}`}
                    style={{ width: `${Math.max(4, item.mrrSharePct)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </section>

        {/* 3. Priority Focus — Risk Accounts (먼저 연락할 고객사) */}
        <section
          aria-labelledby="csm-risk-heading"
          className="mt-8 rounded-2xl border border-[#FECDD3] bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-[#FFE4E6] pb-4 sm:flex-row sm:items-end">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[12px] font-bold text-[#BE123C]">
                <AlertTriangle className="h-3.5 w-3.5" />
                최우선 대응 · {GRADE_LABEL.risk} {riskAccounts.length}곳
              </div>
              <h2
                id="csm-risk-heading"
                className="mt-2 text-[20px] font-bold tracking-[-0.025em] text-[#191F28]"
              >
                먼저 연락할 고객사
              </h2>
              <p className="mt-1 text-[13px] text-[#4E5968]">
                90일 이내 갱신 예정 {riskRenewalSoonCount}곳을 맨 앞에 배치했습니다. 카드를 누르면
                항목별 점수와 추이를 바로 확인할 수 있습니다.
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[11px] font-semibold text-[#8B95A1]">위험군 합계 MRR</p>
              <p className="text-[18px] font-bold text-[#BE123C] tabular-nums">
                {riskTotalMrr.toLocaleString()}원
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {riskAccounts.map((account) => {
              const soon = isRenewalSoon(account);
              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => setSelectedAccountId(account.id)}
                  className="group flex flex-col justify-between rounded-xl border border-[#F0F2F5] bg-[#FAFBFC] p-4 text-left transition-all hover:border-[#FDA4AF] hover:bg-white focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:outline-none"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-bold text-[#191F28] group-hover:text-[#BE123C]">
                          {account.name}
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#4E5968] ring-1 ring-[#E5E8EB]">
                          {account.plan}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          soon
                            ? 'bg-[#E11D48] text-white'
                            : 'bg-white text-[#4E5968] ring-1 ring-[#E5E8EB]'
                        }`}
                      >
                        갱신 D-{account.daysToRenewal}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] tabular-nums">
                      <span className="font-bold text-[#191F28]">
                        MRR {account.mrr.toLocaleString()}원
                      </span>
                      <span className="text-[#6B7684]">{account.score}점</span>
                    </div>

                    <p className="mt-2.5 rounded-lg bg-[#FFF1F2] px-3 py-1.5 text-[12px] font-semibold text-[#9F1239]">
                      위험 이유: {getSignal(account)}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EEF0F2] pt-2.5 text-[12px] text-[#333D4B]">
                    <span className="line-clamp-2 font-medium">다음 행동: {account.nextAction}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#8B95A1] transition-transform group-hover:translate-x-0.5 group-hover:text-[#191F28]" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Upsell Candidates (확장 제안 대상) */}
        <section
          aria-labelledby="csm-upsell-heading"
          className="mt-6 rounded-2xl border border-[#E5E8EB] bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF7F0] px-2.5 py-0.5 text-[12px] font-bold text-[#14532D]">
                <TrendingUp className="h-3.5 w-3.5" />
                {GRADE_LABEL.healthy} 등급 확장 기회 · {upsellAccounts.length}곳
              </div>
              <h2
                id="csm-upsell-heading"
                className="mt-2 text-[18px] font-bold tracking-[-0.02em] text-[#191F28]"
              >
                확장 제안 대상
              </h2>
            </div>
            <p className="text-[13px] font-semibold text-[#14532D] tabular-nums">
              대상군 MRR {upsellTotalMrr.toLocaleString()}원
            </p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {upsellAccounts.map((account) => (
              <button
                key={account.id}
                type="button"
                onClick={() => setSelectedAccountId(account.id)}
                className="group flex flex-col justify-between rounded-xl border border-[#EEF0F2] bg-[#FAFBFC] p-4 text-left transition-all hover:border-[#14532D]/40 hover:bg-white focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:outline-none"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-bold text-[#191F28] group-hover:text-[#14532D]">
                        {account.name}
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#4E5968] ring-1 ring-[#E5E8EB]">
                        {account.plan}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13px] font-semibold text-[#14532D]">
                      {account.upsellOffer}
                    </p>
                  </div>
                  <span className="shrink-0 text-[14px] font-bold text-[#191F28] tabular-nums">
                    {account.mrr.toLocaleString()}원
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF0F2] pt-2.5 text-[12px] text-[#4E5968] tabular-nums">
                  <div className="flex flex-wrap gap-3">
                    <span>
                      활성 좌석 <strong className="text-[#191F28]">{account.metrics.seatUsagePct}%</strong>
                    </span>
                    <span>
                      이벤트 사용률{' '}
                      <strong className="text-[#191F28]">{account.metrics.quotaUsagePct}%</strong>
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#8B95A1] transition-transform group-hover:translate-x-0.5 group-hover:text-[#14532D]" />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 5. Full Accounts Table (Desktop table + Mobile cards) */}
        <section
          aria-labelledby="csm-all-heading"
          className="mt-6 rounded-2xl border border-[#E5E8EB] bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2
                id="csm-all-heading"
                className="text-[18px] font-bold tracking-[-0.02em] text-[#191F28]"
              >
                전체 고객사 ({filteredAccounts.length} / {allAccounts.length}곳)
              </h2>
              <p className="mt-0.5 text-[12px] text-[#6B7684]">
                고객사를 클릭하거나 Enter 키로 열면 항목별 점수와 주별 추이를 볼 수 있습니다.
              </p>
            </div>

            {/* Search & Sort */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8B95A1]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="고객사 이름 검색"
                  aria-label="고객사 이름 검색"
                  className="w-full rounded-xl border border-[#E5E8EB] bg-[#FAFBFC] py-2 pr-3 pl-9 text-[13px] text-[#191F28] outline-none focus:border-[#14532D] focus:bg-white sm:w-52"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="정렬 기준"
                className="rounded-xl border border-[#E5E8EB] bg-[#FAFBFC] px-3 py-2 text-[13px] font-medium text-[#191F28] outline-none focus:border-[#14532D] focus:bg-white"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Grade Filter Pills */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setGradeFilter('all')}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                gradeFilter === 'all'
                  ? 'bg-[#191F28] text-white'
                  : 'border border-[#E5E8EB] bg-white text-[#4E5968] hover:text-[#191F28]'
              }`}
            >
              전체 ({allAccounts.length})
            </button>
            {GRADE_ORDER.map((grade) => {
              const count = gradeSummary.find((g) => g.grade === grade)?.accounts ?? 0;
              const active = gradeFilter === grade;
              return (
                <button
                  key={grade}
                  type="button"
                  onClick={() => setGradeFilter(grade)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#191F28] text-white'
                      : 'border border-[#E5E8EB] bg-white text-[#4E5968] hover:text-[#191F28]'
                  }`}
                >
                  {GRADE_LABEL[grade]} ({count})
                </button>
              );
            })}
          </div>

          {filteredAccounts.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#E5E8EB] py-12 text-center text-[13px] text-[#8B95A1]">
              조건에 맞는 고객사가 없습니다.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="mt-5 hidden overflow-hidden rounded-xl border border-[#E5E8EB] md:block">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className="bg-[#FAFBFC] text-[12px] font-semibold text-[#6B7684]">
                    <tr className="border-b border-[#E5E8EB]">
                      <th className="px-4 py-3">고객사</th>
                      <th className="px-4 py-3">등급</th>
                      <th className="px-4 py-3 text-right">점수</th>
                      <th className="px-4 py-3">요금제</th>
                      <th className="px-4 py-3 text-right">MRR</th>
                      <th className="px-4 py-3 text-right">갱신일</th>
                      <th className="px-4 py-3">주요 신호</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F5] bg-white">
                    {filteredAccounts.map((account) => {
                      const style = GRADE_BADGE_STYLE[account.grade];
                      return (
                        <tr
                          key={account.id}
                          className="transition-colors hover:bg-[#FAFBFC]"
                        >
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => setSelectedAccountId(account.id)}
                              className="group text-left focus-visible:underline focus-visible:outline-none"
                            >
                              <span className="font-bold text-[#191F28] group-hover:text-[#14532D] group-hover:underline">
                                {account.name}
                              </span>
                              <span className="block text-[11px] text-[#8B95A1]">
                                {account.industry}
                              </span>
                            </button>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${style.badge}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                              {GRADE_LABEL[account.grade]}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right font-bold text-[#191F28] tabular-nums">
                            {account.score}점
                            {account.grade === 'onboarding' ? (
                              <span className="block text-[10px] font-normal text-[#8B95A1]">
                                참고
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-[#4E5968]">{account.plan}</td>
                          <td className="px-4 py-3.5 text-right font-semibold text-[#191F28] tabular-nums">
                            {account.mrr.toLocaleString()}원
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            <span
                              className={`font-medium ${
                                isRenewalSoon(account) ? 'text-[#BE123C]' : 'text-[#4E5968]'
                              }`}
                            >
                              D-{account.daysToRenewal}
                            </span>
                            <span className="block font-mono text-[11px] text-[#8B95A1]">
                              {account.renewalDate}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="line-clamp-1 text-[12px] text-[#4E5968]">
                                {getSignal(account)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedAccountId(account.id)}
                                aria-label={`${account.name} 상세 보기`}
                                className="shrink-0 rounded-full p-1 text-[#8B95A1] hover:bg-[#F0F2F5] hover:text-[#191F28]"
                              >
                                <ChevronRight className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List (375px safe, zero horizontal overflow) */}
              <div className="mt-4 space-y-2.5 md:hidden">
                {filteredAccounts.map((account) => {
                  const style = GRADE_BADGE_STYLE[account.grade];
                  return (
                    <button
                      key={account.id}
                      type="button"
                      onClick={() => setSelectedAccountId(account.id)}
                      className="flex w-full flex-col gap-2 rounded-xl border border-[#E5E8EB] bg-[#FAFBFC] p-4 text-left transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:outline-none"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="block truncate text-[15px] font-bold text-[#191F28]">
                            {account.name}
                          </span>
                          <span className="text-[11px] text-[#8B95A1]">
                            {account.industry} · {account.plan}
                          </span>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${style.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                          {GRADE_LABEL[account.grade]}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] tabular-nums">
                        <span className="font-bold text-[#191F28]">
                          {account.score}점 · {account.mrr.toLocaleString()}원
                        </span>
                        <span
                          className={
                            isRenewalSoon(account)
                              ? 'font-semibold text-[#BE123C]'
                              : 'text-[#6B7684]'
                          }
                        >
                          갱신 D-{account.daysToRenewal}
                        </span>
                      </div>

                      <p className="text-[12px] text-[#4E5968]">
                        {getSignal(account)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      {/* 6. Account Detail Slide-Over Panel */}
      <CsmAccountDrawer account={selectedAccount} onClose={closeDrawer} />
    </div>
  );
}

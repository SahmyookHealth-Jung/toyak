'use client';

import { useEffect, useRef } from 'react';
import {
  X,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Calendar,
  Users,
  Layers,
  Ticket,
  CreditCard,
  MessageSquare,
  Activity,
} from 'lucide-react';
import {
  DRIVER_LABEL,
  DRIVER_MAX,
  GRADE_LABEL,
  isRenewalSoon,
  type CsmAccount,
  type HealthDriver,
  type HealthGrade,
} from '@/lib/csm/health';

const DRIVER_ORDER: readonly HealthDriver[] = [
  'activity',
  'trend',
  'breadth',
  'support',
  'billing',
  'nps',
];

export const GRADE_BADGE_STYLE: Record<
  HealthGrade,
  { badge: string; dot: string; bar: string; border: string }
> = {
  risk: {
    badge: 'bg-[#FFF1F2] text-[#BE123C] ring-1 ring-[#FECDD3]',
    dot: 'bg-[#E11D48]',
    bar: 'bg-[#E11D48]',
    border: 'border-[#FECDD3]',
  },
  watch: {
    badge: 'bg-[#FFFBEB] text-[#B45309] ring-1 ring-[#FDE68A]',
    dot: 'bg-[#D97706]',
    bar: 'bg-[#D97706]',
    border: 'border-[#FDE68A]',
  },
  onboarding: {
    badge: 'bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#BFDBFE]',
    dot: 'bg-[#2563EB]',
    bar: 'bg-[#2563EB]',
    border: 'border-[#BFDBFE]',
  },
  healthy: {
    badge: 'bg-[#EDF7F0] text-[#14532D] ring-1 ring-[#D8E8DD]',
    dot: 'bg-[#14532D]',
    bar: 'bg-[#14532D]',
    border: 'border-[#D8E8DD]',
  },
};

function WeeklyUsersChart({
  weeklyUsers,
  isRisk,
}: {
  weeklyUsers: number[];
  isRisk: boolean;
}) {
  if (weeklyUsers.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#E5E8EB] py-8 text-center text-[13px] text-[#8B95A1]">
        데이터 없음
      </div>
    );
  }

  const width = 420;
  const height = 128;
  const padX = 14;
  const padY = 16;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const maxVal = Math.max(...weeklyUsers, 1);
  const minVal = Math.min(...weeklyUsers, 0);
  const range = Math.max(maxVal - minVal, 1);

  const coords = weeklyUsers.map((val, idx) => {
    const x =
      weeklyUsers.length === 1
        ? padX + plotW / 2
        : padX + (idx / (weeklyUsers.length - 1)) * plotW;
    const y = padY + plotH - ((val - minVal) / range) * plotH;
    return { x, y, val };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x.toFixed(1)},${(padY + plotH).toFixed(1)} ` +
        coords.map((c) => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ') +
        ` L ${coords[coords.length - 1].x.toFixed(1)},${(padY + plotH).toFixed(1)} Z`
      : '';

  const strokeColor = isRisk ? '#E11D48' : '#14532D';
  const fillColor = isRisk ? '#FFE4E6' : '#DCFCE7';
  const latest = weeklyUsers[weeklyUsers.length - 1];
  const peak = Math.max(...weeklyUsers);
  const low = Math.min(...weeklyUsers);

  return (
    <div className="rounded-xl border border-[#EEF0F2] bg-[#FAFBFC] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#6B7684] tabular-nums">
        <span>최근 {weeklyUsers.length}주 추이</span>
        <span>
          최근 <strong className="text-[#191F28]">{latest}명</strong> · 최고 {peak}명 · 최저 {low}명
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-32 w-full overflow-visible"
        role="img"
        aria-label={`주별 활성 사용자 추이 (최근 ${weeklyUsers.length}주, 최근 ${latest}명)`}
      >
        {/* Subtle horizontal reference lines */}
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#E5E8EB"
          strokeDasharray="3 3"
        />
        <line
          x1={padX}
          y1={padY + plotH / 2}
          x2={width - padX}
          y2={padY + plotH / 2}
          stroke="#EEF0F2"
          strokeDasharray="3 3"
        />
        <line
          x1={padX}
          y1={padY + plotH}
          x2={width - padX}
          y2={padY + plotH}
          stroke="#E5E8EB"
        />

        {areaPath ? <path d={areaPath} fill={fillColor} fillOpacity="0.55" /> : null}

        {coords.length > 1 ? (
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        ) : null}

        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4 : 2.5}
            fill={idx === coords.length - 1 ? strokeColor : '#FFFFFF'}
            stroke={strokeColor}
            strokeWidth="1.8"
          />
        ))}
      </svg>
      <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[#8B95A1]">
        <span>W1</span>
        {weeklyUsers.length > 2 ? <span>W{Math.ceil(weeklyUsers.length / 2)}</span> : null}
        <span>W{weeklyUsers.length} (최근)</span>
      </div>
    </div>
  );
}

interface CsmAccountDrawerProps {
  account: CsmAccount | null;
  onClose: () => void;
}

export function CsmAccountDrawer({ account, onClose }: CsmAccountDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!account) return;
    const opener = document.activeElement;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'Tab') {
        // 패널 안에서 초점을 받는 요소는 닫기 버튼뿐이라, 뒤쪽 화면으로 넘어가지 않게 붙잡아 둔다.
        event.preventDefault();
        closeButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [account, onClose]);

  if (!account) return null;

  const gradeStyle = GRADE_BADGE_STYLE[account.grade];
  const { metrics } = account;
  const showsWeakness = account.grade !== 'healthy';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csm-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-[540px] flex-col overflow-y-auto overscroll-contain bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Drawer Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#E5E8EB] bg-white/95 px-6 py-5 backdrop-blur-sm">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${gradeStyle.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${gradeStyle.dot}`} />
                {GRADE_LABEL[account.grade]}
              </span>
              <span className="rounded-full bg-[#F5F6F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#4E5968]">
                {account.plan}
              </span>
              <span className="text-[12px] text-[#8B95A1]">{account.industry}</span>
            </div>

            <h2
              id="csm-drawer-title"
              className="mt-2 text-[22px] font-bold tracking-[-0.025em] text-[#191F28]"
            >
              {account.name}
            </h2>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#4E5968] tabular-nums">
              <span className="font-bold text-[#191F28]">
                {account.score}점{account.grade === 'onboarding' ? ' (참고)' : ''}
              </span>
              <span>MRR {account.mrr.toLocaleString()}원</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#8B95A1]" />
                {account.renewalDate} (D-{account.daysToRenewal})
              </span>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="상세 패널 닫기"
            className="shrink-0 rounded-full p-2 text-[#6B7684] transition-colors hover:bg-[#F5F6F7] hover:text-[#191F28]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-6 px-6 py-6">
          {/* Alert / Upsell Context */}
          {account.alert ? (
            <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] p-4">
              <div className="flex items-center gap-2 text-[12px] font-bold text-[#BE123C]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>즉시 위험 분류 사유</span>
                {isRenewalSoon(account) ? (
                  <span className="rounded-full bg-[#E11D48] px-2 py-0.5 text-[10px] text-white">
                    90일 내 갱신
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-[14px] font-semibold text-[#881337]">{account.alert}</p>
            </div>
          ) : null}

          {account.upsellOffer ? (
            <div className="rounded-2xl border border-[#D8E8DD] bg-[#EDF7F0] p-4">
              <div className="flex items-center gap-2 text-[12px] font-bold text-[#14532D]">
                <TrendingUp className="h-4 w-4 shrink-0" />
                <span>확장 제안 대상</span>
              </div>
              <p className="mt-1.5 text-[14px] font-semibold text-[#14532D]">
                {account.upsellOffer}
              </p>
            </div>
          ) : null}

          {/* Next Action */}
          <div className="rounded-2xl border border-[#E5E8EB] bg-[#F7F8F9] p-4">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#191F28]">
              <ArrowRight className="h-3.5 w-3.5 text-[#14532D]" />
              다음 행동
            </div>
            <p className="mt-1.5 text-[14px] leading-relaxed font-medium text-[#333D4B]">
              {account.nextAction}
            </p>
          </div>

          {/* Score Breakdown Bars */}
          <div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-[15px] font-bold text-[#191F28]">항목별 점수</h3>
              <span className="text-[12px] text-[#8B95A1]">
                {showsWeakness ? (
                  <>
                    가장 약한 항목:{' '}
                    <strong className="text-[#333D4B]">{DRIVER_LABEL[account.weakest]}</strong>
                  </>
                ) : (
                  '주의가 필요한 항목 없음'
                )}
              </span>
            </div>

            <div className="mt-3.5 space-y-3">
              {DRIVER_ORDER.map((driver) => {
                const value = account.points[driver];
                const max = DRIVER_MAX[driver];
                const isWeakest = showsWeakness && account.weakest === driver;
                const pct = value === null ? 0 : Math.min(100, Math.round((value / max) * 100));

                return (
                  <div key={driver}>
                    <div className="flex items-center justify-between text-[13px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-[#333D4B]">{DRIVER_LABEL[driver]}</span>
                        {isWeakest ? (
                          <span className="rounded bg-[#FFF1F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#BE123C]">
                            취약
                          </span>
                        ) : null}
                      </div>
                      {value === null ? (
                        <span className="text-[12px] font-medium text-[#8B95A1]">데이터 없음</span>
                      ) : (
                        <span className="font-semibold text-[#191F28] tabular-nums">
                          {value} / {max}점
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F0F2F5]">
                      {value === null ? (
                        <div className="h-full w-full bg-[repeating-linear-gradient(45deg,#E5E8EB,#E5E8EB_4px,#F5F6F7_4px,#F5F6F7_8px)]" />
                      ) : (
                        <div
                          className={`h-full rounded-full transition-all ${
                            isWeakest ? 'bg-[#E11D48]' : 'bg-[#14532D]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weekly Users Trend */}
          <div>
            <h3 className="mb-3 text-[15px] font-bold text-[#191F28]">주별 활성 사용자 추이</h3>
            <WeeklyUsersChart
              weeklyUsers={account.weeklyUsers}
              isRisk={account.grade === 'risk'}
            />
          </div>

          {/* Core Metrics Grid */}
          <div>
            <h3 className="mb-3 text-[15px] font-bold text-[#191F28]">주요 지표</h3>
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="rounded-xl border border-[#EEF0F2] bg-[#FAFBFC] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7684]">
                  <Users className="h-3.5 w-3.5" /> 활성 좌석 비율
                </div>
                <p className="mt-1.5 text-[16px] font-bold text-[#191F28] tabular-nums">
                  {metrics.seatUsagePct}%
                </p>
                <p className="mt-0.5 text-[11px] text-[#8B95A1] tabular-nums">
                  계약 {account.seats}좌석
                </p>
              </div>

              <div className="rounded-xl border border-[#EEF0F2] bg-[#FAFBFC] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7684]">
                  <Activity className="h-3.5 w-3.5" /> 4주 사용 추세
                </div>
                <p className="mt-1.5 text-[16px] font-bold text-[#191F28] tabular-nums">
                  {metrics.usageChangePct === null
                    ? '데이터 없음'
                    : `${metrics.usageChangePct > 0 ? '+' : ''}${metrics.usageChangePct}%`}
                </p>
                <p className="mt-0.5 text-[11px] text-[#8B95A1]">이전 4주 대비</p>
              </div>

              <div className="rounded-xl border border-[#EEF0F2] bg-[#FAFBFC] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7684]">
                  <Layers className="h-3.5 w-3.5" /> 기능 활용 · 이벤트
                </div>
                <p className="mt-1.5 text-[16px] font-bold text-[#191F28] tabular-nums">
                  {metrics.featuresUsed}개 · {metrics.quotaUsagePct}%
                </p>
                <p className="mt-0.5 text-[11px] text-[#8B95A1]">핵심 기능 / 이벤트 사용률</p>
              </div>

              <div className="rounded-xl border border-[#EEF0F2] bg-[#FAFBFC] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7684]">
                  <Ticket className="h-3.5 w-3.5" /> 고객 지원 (90일)
                </div>
                <p className="mt-1.5 text-[16px] font-bold text-[#191F28] tabular-nums">
                  {metrics.tickets90d}건
                </p>
                <p
                  className={`mt-0.5 text-[11px] tabular-nums ${
                    metrics.openHighTickets > 0
                      ? 'font-semibold text-[#BE123C]'
                      : 'text-[#8B95A1]'
                  }`}
                >
                  미해결 긴급 {metrics.openHighTickets}건
                </p>
              </div>

              <div className="rounded-xl border border-[#EEF0F2] bg-[#FAFBFC] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7684]">
                  <CreditCard className="h-3.5 w-3.5" /> 결제 상태
                </div>
                <p
                  className={`mt-1.5 text-[16px] font-bold tabular-nums ${
                    metrics.overdueDays > 0 ? 'text-[#BE123C]' : 'text-[#14532D]'
                  }`}
                >
                  {metrics.overdueDays > 0 ? `${metrics.overdueDays}일 연체` : '정상 납부'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#8B95A1]">연체 일수 기준</p>
              </div>

              <div className="rounded-xl border border-[#EEF0F2] bg-[#FAFBFC] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7684]">
                  <MessageSquare className="h-3.5 w-3.5" /> NPS (최근 180일)
                </div>
                <p className="mt-1.5 text-[16px] font-bold text-[#191F28] tabular-nums">
                  {metrics.npsScore === null ? '데이터 없음' : `${metrics.npsScore}점`}
                </p>
                <p className="mt-0.5 text-[11px] text-[#8B95A1]">10점 만점 기준</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

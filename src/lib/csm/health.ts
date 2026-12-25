import snapshot from '@/lib/data/csm-snapshot.json';

// CSM Health Score 화면용 데이터.
// 점수는 supabase/csm/02_health_score.sql이 계산하고, csm.dashboard_snapshot() 결과를 JSON으로 저장해 읽는다.
// csm 스키마를 공개 API에 열지 않아도 되고, Supabase 연결이 없어도 화면이 동작한다.
// 모든 고객사와 수치는 가상 데이터다.

export type HealthGrade = 'healthy' | 'watch' | 'risk' | 'onboarding';
export type HealthDriver = 'activity' | 'breadth' | 'trend' | 'support' | 'nps' | 'billing';
export type CsmPlan = 'Starter' | 'Growth' | 'Enterprise';

export interface CsmAccount {
  id: string;
  name: string;
  industry: string;
  plan: CsmPlan;
  seats: number;
  /** 월 구독료(원) */
  mrr: number;
  renewalDate: string;
  daysToRenewal: number;
  /** 0~100. 온보딩 중인 고객사의 점수는 참고용이다. */
  score: number;
  grade: HealthGrade;
  /** 점수와 상관없이 위험으로 분류한 이유 */
  alert: string | null;
  /** 만점 대비 가장 많이 잃은 항목 */
  weakest: HealthDriver;
  nextAction: string;
  upsellOffer: string | null;
  metrics: {
    seatUsagePct: number;
    featuresUsed: number;
    /** 최근 4주 사용자 수를 이전 4주와 비교한 증감률. 데이터가 부족하면 null */
    usageChangePct: number | null;
    quotaUsagePct: number;
    tickets90d: number;
    openHighTickets: number;
    npsScore: number | null;
    overdueDays: number;
  };
  /** 항목별 점수. null은 측정할 데이터가 없어 계산에서 제외했다는 뜻이다. */
  points: Record<HealthDriver, number | null>;
  /** 주별 활성 사용자 수(오래된 순, 최대 16주) */
  weeklyUsers: number[];
}

export interface GradeSummary {
  grade: HealthGrade;
  accounts: number;
  mrr: number;
  mrrSharePct: number;
}

export const GRADE_ORDER: readonly HealthGrade[] = ['risk', 'watch', 'onboarding', 'healthy'];

export const GRADE_LABEL: Record<HealthGrade, string> = {
  healthy: '건강',
  watch: '주의',
  risk: '위험',
  onboarding: '온보딩',
};

export const DRIVER_LABEL: Record<HealthDriver, string> = {
  activity: '활성 좌석',
  breadth: '기능 활용',
  trend: '사용 추세',
  support: '고객 지원',
  nps: 'NPS',
  billing: '결제',
};

/** 항목별 배점(합계 100) */
export const DRIVER_MAX: Record<HealthDriver, number> = {
  activity: 25,
  breadth: 15,
  trend: 20,
  support: 15,
  nps: 10,
  billing: 15,
};

const RENEWAL_WINDOW_DAYS = 90;

const accounts = snapshot.accounts as CsmAccount[];

/** 점수 계산 기준일 (YYYY-MM-DD) */
export const CSM_AS_OF: string = snapshot.asOf;

export function getCsmAccounts(): readonly CsmAccount[] {
  return accounts;
}

export function getCsmAccountById(id: string): CsmAccount | undefined {
  return accounts.find((account) => account.id === id);
}

export function isRenewalSoon(account: CsmAccount): boolean {
  return account.daysToRenewal <= RENEWAL_WINDOW_DAYS;
}

function sumMrr(list: readonly CsmAccount[]): number {
  return list.reduce((sum, account) => sum + account.mrr, 0);
}

/** 등급별 고객사 수와 매출. GRADE_ORDER 순서로 반환한다. */
export function getGradeSummary(): GradeSummary[] {
  const total = sumMrr(accounts);
  return GRADE_ORDER.map((grade) => {
    const list = accounts.filter((account) => account.grade === grade);
    const mrr = sumMrr(list);
    return {
      grade,
      accounts: list.length,
      mrr,
      mrrSharePct: Math.round((1000 * mrr) / total) / 10,
    };
  });
}

/** 먼저 연락할 고객사: 위험 등급 중 갱신이 90일 이내인 곳을 앞에, 그다음 매출이 큰 순 */
export function getRiskAccounts(): CsmAccount[] {
  return accounts
    .filter((account) => account.grade === 'risk')
    .sort((a, b) => Number(isRenewalSoon(b)) - Number(isRenewalSoon(a)) || b.mrr - a.mrr);
}

/** 확장 제안 대상: 매출이 큰 순 */
export function getUpsellAccounts(): CsmAccount[] {
  return accounts.filter((account) => account.upsellOffer !== null).sort((a, b) => b.mrr - a.mrr);
}

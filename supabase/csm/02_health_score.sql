-- ToYak CSM — Health Score 계산
-- 01_schema_seed.sql 실행 후 실행한다. 점수 기준과 근거는 docs/csm/health-score.md에 있다.

begin;

drop function if exists csm.dashboard_snapshot();
drop view if exists csm.portfolio_summary;
drop view if exists csm.account_health;

-- 고객사별 점수, 등급, 이유, 다음 행동
create view csm.account_health as
with
usage as (
  select
    u.account_id,
    count(*) as weeks,
    avg(u.active_users) filter (where u.week_start >= s.as_of - 28) as users_recent,
    avg(u.active_users) filter (where u.week_start < s.as_of - 28 and u.week_start >= s.as_of - 56) as users_previous,
    avg(u.core_features_used) filter (where u.week_start >= s.as_of - 28) as features_recent,
    sum(u.events_tracked) filter (where u.week_start >= s.as_of - 28) * 30 / 28.0 as events_monthly
  from csm.weekly_usage u
  cross join csm.settings s
  group by u.account_id
),
support as (
  select
    t.account_id,
    count(*) filter (where t.opened_on >= s.as_of - 90) as tickets_90d,
    count(*) filter (where t.opened_on >= s.as_of - 90 and t.severity = 'high') as high_90d,
    count(*) filter (where t.resolved_on is null and t.severity = 'high') as high_open
  from csm.support_tickets t
  cross join csm.settings s
  group by t.account_id
),
nps as (
  select distinct on (r.account_id) r.account_id, r.score
  from csm.nps_responses r
  cross join csm.settings s
  where r.responded_on >= s.as_of - 180
  order by r.account_id, r.responded_on desc
),
billing as (
  select
    i.account_id,
    coalesce(max(s.as_of - i.due_on) filter (where i.paid_on is null and i.due_on < s.as_of), 0) as overdue_days,
    count(*) filter (where i.paid_on > i.due_on) as late_payments
  from csm.invoices i
  cross join csm.settings s
  group by i.account_id
),
metrics as (
  select
    a.*,
    s.as_of,
    s.as_of - a.contract_start as tenure_days,
    a.renewal_date - s.as_of as days_to_renewal,
    s.as_of - a.contract_start < 60 as is_onboarding,
    coalesce(u.users_recent, 0) / a.seats as seat_usage,
    coalesce(u.features_recent, 0) as features_used,
    -- 비교할 이전 4주가 온전히 있을 때만 추세를 판단한다.
    case when u.weeks >= 8 and u.users_previous > 0
      then u.users_recent / u.users_previous - 1 end as usage_change,
    coalesce(u.events_monthly, 0) / a.monthly_event_quota as quota_usage,
    coalesce(t.tickets_90d, 0) as tickets_90d,
    coalesce(t.high_90d, 0) as high_90d,
    coalesce(t.high_open, 0) as high_open,
    n.score as nps_score,
    coalesce(b.overdue_days, 0) as overdue_days,
    coalesce(b.late_payments, 0) as late_payments
  from csm.accounts a
  cross join csm.settings s
  left join usage u on u.account_id = a.id
  left join support t on t.account_id = a.id
  left join nps n on n.account_id = a.id
  left join billing b on b.account_id = a.id
),
points as (
  select
    m.*,
    -- 활성도 25점: 좌석의 70%가 매주 쓰면 만점
    25 * least(m.seat_usage / 0.7, 1) as p_activity,
    -- 기능 활용 15점: 핵심 기능 8개 중 6개를 쓰면 만점
    15 * least(m.features_used / 6.0, 1) as p_breadth,
    -- 사용 추세 20점: 유지·증가면 만점, 40% 이상 줄면 0점. 데이터가 부족하면 null
    case when m.usage_change is not null
      then 20 * least(greatest(1 + m.usage_change / 0.4, 0), 1) end as p_trend,
    -- 지원 15점: 미해결 긴급 문의를 가장 크게 감점
    greatest(0, 15 - 5 * m.high_open - 2 * m.high_90d - 0.5 * (m.tickets_90d - m.high_90d)) as p_support,
    -- NPS 10점: 최근 180일 응답이 없으면 null
    case
      when m.nps_score >= 9 then 10
      when m.nps_score >= 7 then 7
      when m.nps_score is not null then 4 * m.nps_score / 6.0
    end as p_nps,
    -- 결제 15점: 현재 연체 기간과 최근 6개월 지연 횟수
    greatest(0, case
      when m.overdue_days > 30 then 0
      when m.overdue_days > 14 then 4
      when m.overdue_days > 0 then 8
      else 15
    end - 2.0 * m.late_payments) as p_billing
  from metrics m
),
scored as (
  select
    p.*,
    -- 데이터가 없는 항목은 0점으로 처리하지 않고, 측정된 항목만으로 100점 환산한다.
    round((
      100 * (p_activity + p_breadth + coalesce(p_trend, 0) + p_support + coalesce(p_nps, 0) + p_billing)
      / (70 + case when p_trend is null then 0 else 20 end + case when p_nps is null then 0 else 10 end)
    )::numeric)::int as score,
    -- 점수가 높아도 놓치면 안 되는 상황. 하나라도 해당하면 위험 등급이다.
    case
      when overdue_days > 30 then 'overdue'
      when is_onboarding and tenure_days >= 30 and seat_usage < 0.3 then 'onboarding_delay'
      when not is_onboarding and usage_change <= -0.4 then 'usage_drop'
      when not is_onboarding and days_to_renewal <= 90 and usage_change <= -0.2 then 'renewal_usage_drop'
      when not is_onboarding and days_to_renewal <= 90 and seat_usage < 0.3 then 'renewal_low_usage'
    end as alert
  from points p
),
graded as (
  select
    s.*,
    case
      when is_onboarding and alert is null then 'onboarding'
      when alert is not null or score < 60 then 'risk'
      -- 긴급 문의가 미해결이거나 현재 연체 중이면 점수가 높아도 건강으로 보지 않는다.
      when score < 80 or high_open > 0 or overdue_days > 0 then 'watch'
      else 'healthy'
    end as grade,
    -- 만점 대비 가장 많이 잃은 항목
    (select d.driver
     from (values
       ('activity', p_activity / 25), ('breadth', p_breadth / 15), ('trend', p_trend / 20),
       ('support', p_support / 15), ('nps', p_nps / 10), ('billing', p_billing / 15)
     ) as d(driver, ratio)
     where d.ratio is not null
     order by d.ratio, d.driver
     limit 1) as weakest
  from scored s
)
select
  id as account_id, name, industry, plan, seats, mrr, contract_start, renewal_date, days_to_renewal,
  score, grade,
  case alert
    when 'overdue' then '30일 넘게 미납'
    when 'onboarding_delay' then '도입 30일이 지났지만 활성 좌석 30% 미만'
    when 'usage_drop' then '최근 4주 사용자 40% 이상 감소'
    when 'renewal_usage_drop' then '갱신 90일 이내에 사용자 20% 이상 감소'
    when 'renewal_low_usage' then '갱신 90일 이내에 활성 좌석 30% 미만'
  end as alert,
  weakest,
  case
    when alert = 'overdue' then '재무 담당자와 미납 사유를 확인하고 납부 일정 합의'
    when alert = 'onboarding_delay' then '도입 목표를 다시 정하고 핵심 사용자 대상 실습 교육 진행'
    when alert in ('usage_drop', 'renewal_usage_drop') then '사용이 줄어든 팀과 이유를 확인하고 2주 회복 계획 합의'
    when alert = 'renewal_low_usage' then '갱신 전에 쓰지 않는 좌석을 확인하고 활용 계획이나 좌석 조정안 제시'
    when high_open > 0 then '미해결 긴급 문의의 처리 일정을 공유하고 매주 진행 상황 안내'
    when grade in ('risk', 'watch') then case weakest
      when 'trend' then '사용이 줄어든 팀과 이유를 확인하고 2주 회복 계획 합의'
      when 'activity' then '쓰지 않는 좌석을 확인하고 역할별 활용 교육 제안'
      when 'breadth' then '업종별 활용 사례로 미사용 기능 1개 도입 제안'
      when 'support' then '반복된 문의 유형을 정리해 재발 방지 방법 안내'
      when 'nps' then '낮은 점수의 이유를 듣는 30분 인터뷰 요청'
      when 'billing' then '결제 지연 사유와 청구 담당자 확인'
    end
    when grade = 'onboarding' then '30일 도입 목표 점검'
    when seat_usage >= 0.85 or quota_usage >= 0.8 then '성과를 공유하고 확장 제안'
    else '정기 점검 유지'
  end as next_action,
  -- 업셀은 건강한 고객사에게만 제안한다. 문제를 겪는 고객사에게 먼저 파는 일을 막기 위해서다.
  case
    when grade <> 'healthy' then null
    when quota_usage >= 0.8 and plan <> 'Enterprise' then '상위 요금제'
    when seat_usage >= 0.85 then '좌석 추가'
    when quota_usage >= 0.8 then '이벤트 한도 추가'
  end as upsell_offer,
  round((100 * seat_usage)::numeric)::int as seat_usage_pct,
  round(features_used::numeric, 1) as features_used,
  round((100 * usage_change)::numeric)::int as usage_change_pct,
  round((100 * quota_usage)::numeric)::int as quota_usage_pct,
  tickets_90d, high_open, nps_score, overdue_days,
  round(p_activity::numeric, 1) as p_activity,
  round(p_breadth::numeric, 1) as p_breadth,
  round(p_trend::numeric, 1) as p_trend,
  round(p_support::numeric, 1) as p_support,
  round(p_nps::numeric, 1) as p_nps,
  round(p_billing::numeric, 1) as p_billing
from graded;

-- 등급별 고객사 수와 매출
create view csm.portfolio_summary as
select
  grade,
  count(*) as accounts,
  sum(mrr) as mrr,
  round(100.0 * sum(mrr) / sum(sum(mrr)) over (), 1) as mrr_share_pct,
  count(*) filter (where days_to_renewal <= 90) as renewals_90d,
  coalesce(sum(mrr) filter (where days_to_renewal <= 90), 0) as renewal_mrr_90d
from csm.account_health
group by grade;

-- 화면용 스냅샷. 결과를 src/lib/data/csm-snapshot.json에 저장해 앱에서 읽는다.
create function csm.dashboard_snapshot() returns jsonb
language sql stable
as $$
  select jsonb_build_object(
    'asOf', (select as_of from csm.settings),
    'accounts', (
      select jsonb_agg(
        jsonb_build_object(
          'id', h.account_id, 'name', h.name, 'industry', h.industry, 'plan', h.plan,
          'seats', h.seats, 'mrr', h.mrr, 'renewalDate', h.renewal_date, 'daysToRenewal', h.days_to_renewal,
          'score', h.score, 'grade', h.grade, 'alert', h.alert, 'weakest', h.weakest,
          'nextAction', h.next_action, 'upsellOffer', h.upsell_offer,
          'metrics', jsonb_build_object(
            'seatUsagePct', h.seat_usage_pct, 'featuresUsed', h.features_used,
            'usageChangePct', h.usage_change_pct, 'quotaUsagePct', h.quota_usage_pct,
            'tickets90d', h.tickets_90d, 'openHighTickets', h.high_open,
            'npsScore', h.nps_score, 'overdueDays', h.overdue_days
          ),
          'points', jsonb_build_object(
            'activity', h.p_activity, 'breadth', h.p_breadth, 'trend', h.p_trend,
            'support', h.p_support, 'nps', h.p_nps, 'billing', h.p_billing
          ),
          'weeklyUsers', (
            select jsonb_agg(u.active_users order by u.week_start)
            from csm.weekly_usage u where u.account_id = h.account_id
          )
        )
        order by h.account_id
      )
      from csm.account_health h
    )
  )
$$;

commit;

-- 결과 확인 1: 등급별 요약
select * from csm.portfolio_summary order by mrr desc;

-- 결과 확인 2: 먼저 연락할 고객사 (위험 등급, 갱신이 가깝고 매출이 큰 순)
select name, plan, mrr, score, alert, weakest, days_to_renewal, next_action
from csm.account_health
where grade = 'risk'
order by days_to_renewal <= 90 desc, mrr desc;

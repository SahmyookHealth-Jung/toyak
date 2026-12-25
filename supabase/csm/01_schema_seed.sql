-- ToYak CSM — 가상 고객사 50곳 데이터
-- Supabase SQL Editor에서 이 파일을 실행한 뒤 02_health_score.sql을 실행한다. 여러 번 실행해도 결과가 같다.
--
-- 설정: 마테크·CRM SaaS 회사의 CSM이 D2C 고객사 50곳을 관리한다.
-- 모든 고객사와 수치는 이 파일이 만든 가상 데이터이며 실제 회사와 관련이 없다.
-- csm 스키마는 Supabase 공개 API에 노출되지 않는다. (다시 실행하면 csm 스키마만 지우고 새로 만든다)

begin;

drop schema if exists csm cascade;
create schema csm;
revoke all on schema csm from public;

-- 점수 계산 기준일. current_date 대신 고정값을 써야 언제 실행해도 같은 결과가 나온다.
create table csm.settings (
  id boolean primary key default true check (id),
  as_of date not null
);
insert into csm.settings (as_of) values ('2026-12-21');

create table csm.accounts (
  id text primary key,
  name text not null,
  industry text not null,
  plan text not null check (plan in ('Starter', 'Growth', 'Enterprise')),
  seats integer not null check (seats > 0),
  monthly_event_quota bigint not null,
  mrr integer not null,
  contract_start date not null,
  renewal_date date not null
);

create table csm.weekly_usage (
  account_id text not null references csm.accounts(id),
  week_start date not null,
  active_users integer not null,
  core_features_used integer not null check (core_features_used between 0 and 8),
  events_tracked bigint not null,
  primary key (account_id, week_start)
);

create table csm.support_tickets (
  id text primary key,
  account_id text not null references csm.accounts(id),
  opened_on date not null,
  severity text not null check (severity in ('normal', 'high')),
  topic text not null,
  resolved_on date
);

create table csm.nps_responses (
  account_id text not null references csm.accounts(id),
  responded_on date not null,
  score integer not null check (score between 0 and 10),
  primary key (account_id, responded_on)
);

create table csm.invoices (
  account_id text not null references csm.accounts(id),
  due_on date not null,
  amount integer not null,
  paid_on date,
  primary key (account_id, due_on)
);

-- 정책 없이 RLS를 켜서, 스키마가 실수로 공개되더라도 공개 키로는 읽을 수 없게 한다.
alter table csm.settings        enable row level security;
alter table csm.accounts        enable row level security;
alter table csm.weekly_usage    enable row level security;
alter table csm.support_tickets enable row level security;
alter table csm.nps_responses   enable row level security;
alter table csm.invoices        enable row level security;

-- 문자열을 0~1 사이 고정 난수로 바꾼다. random()과 달리 실행할 때마다 같은 값이 나온다.
create function csm.seeded(seed text) returns double precision
language sql immutable
as $$ select ('x' || substr(md5(seed), 1, 8))::bit(32)::bigint / 4294967295.0 $$;

-- 고객사 유형. 데이터를 만들 때만 쓰고 저장하지 않는다. (점수 계산이 정답을 미리 볼 수 없게 하기 위해)
create temporary table csm_profile on commit drop as
select
  n,
  'acc_' || lpad(n::text, 3, '0') as account_id,
  case
    when r <= 20 then 'steady'
    when r <= 29 then 'growing'
    when r <= 36 then 'declining'
    when r <= 40 then 'support_heavy'
    when r <= 43 then 'late_payer'
    when r <= 48 then 'onboarding'
    else 'silent'
  end as kind
from (
  select n, row_number() over (order by md5('profile' || n)) as r
  from generate_series(1, 50) as n
) shuffled;

insert into csm.accounts
select
  account_id,
  industry || ' D2C ' || lpad(n::text, 2, '0'),
  industry,
  plan,
  seats,
  case plan when 'Starter' then 100000 when 'Growth' then 1000000 else 10000000 end,
  case plan
    when 'Starter' then 290000
    when 'Growth' then 490000 + seats * 30000
    else 1500000 + seats * 25000
  end,
  contract_start,
  -- 1년 단위 계약의 다음 갱신일
  (contract_start + make_interval(years => extract(year from age(as_of, contract_start))::int + 1))::date
from (
  select
    p.*,
    s.as_of,
    (array['뷰티', '식품', '패션', '리빙', '헬스케어'])[1 + (p.n % 5)] as industry,
    plan.plan,
    case plan.plan
      when 'Starter' then 3 + floor(csm.seeded('seats' || n) * 6)::int
      when 'Growth' then 10 + floor(csm.seeded('seats' || n) * 21)::int
      else 40 + floor(csm.seeded('seats' || n) * 61)::int
    end as seats,
    s.as_of - case p.kind
      when 'onboarding' then 16 + floor(csm.seeded('start' || n) * 40)::int
      else 150 + floor(csm.seeded('start' || n) * 750)::int
    end as contract_start
  from csm_profile p
  cross join csm.settings s
  cross join lateral (
    select case
      when csm.seeded('plan' || p.n) < 0.4 then 'Starter'
      when csm.seeded('plan' || p.n) < 0.8 then 'Growth'
      else 'Enterprise'
    end as plan
  ) plan
) base;

-- 최근 16주 사용량. k = 0이 가장 최근에 끝난 주다.
insert into csm.weekly_usage
select
  account_id,
  week_start,
  least(seats, greatest(0, round(seats * level * (0.93 + 0.14 * csm.seeded('users' || n || '-' || k)))))::int,
  least(8, greatest(1, round(2 + 6 * level * (0.85 + 0.3 * csm.seeded('features' || n)))))::int,
  round(monthly_event_quota * 7 / 30.0 * quota_level * (0.95 + 0.1 * csm.seeded('events' || n || '-' || k)))::bigint
from (
  select
    a.id as account_id, a.seats, a.monthly_event_quota, p.n, k,
    s.as_of - 7 * (k + 1) as week_start,
    case p.kind
      when 'steady' then 0.55 + 0.25 * csm.seeded('level' || p.n)
      when 'growing' then 0.95 - 0.022 * k
      when 'declining' then
        (0.60 + 0.20 * csm.seeded('level' || p.n))
        * (1 - (0.35 + 0.35 * csm.seeded('drop' || p.n)) * greatest(0, 6 - k) / 6.0)
      when 'support_heavy' then 0.50 + 0.15 * csm.seeded('level' || p.n)
      when 'late_payer' then 0.45 + 0.20 * csm.seeded('level' || p.n)
      when 'onboarding' then
        (0.10 + 0.65 * csm.seeded('level' || p.n))
        * least(1, (s.as_of - 7 * k - a.contract_start) / 35.0)
      else 0.14 + 0.08 * csm.seeded('level' || p.n)
    end as level,
    case p.kind
      when 'growing' then 0.92 - 0.02 * k
      when 'silent' then 0.10
      when 'onboarding' then 0.20
      when 'declining' then 0.50 - 0.04 * greatest(0, 6 - k)
      else 0.35 + 0.30 * csm.seeded('quota' || p.n)
    end as quota_level
  from csm.accounts a
  join csm_profile p on p.account_id = a.id
  cross join csm.settings s
  cross join generate_series(0, 15) as k
) usage
where week_start >= (select contract_start from csm.accounts where id = usage.account_id);

insert into csm.support_tickets
select
  'tk_' || lpad(n::text, 3, '0') || '_' || i,
  account_id,
  opened_on,
  severity,
  (array['이벤트 수집 누락', '세그먼트 동기화 지연', '발송 템플릿 오류', '권한·계정 문의', '리포트 사용법 문의'])
    [1 + floor(csm.seeded('topic' || n || '-' || i) * 5)::int],
  case
    when kind = 'support_heavy' and i <= 2 then null
    else least(as_of, opened_on + 1 + floor(csm.seeded('fix' || n || '-' || i) * 6)::int)
  end
from (
  select
    p.n, p.kind, p.account_id, i, s.as_of,
    greatest(
      a.contract_start,
      s.as_of - (case when p.kind = 'support_heavy' and i <= 2 then 6 else 8 end)
              - floor(csm.seeded('open' || p.n || '-' || i)
                      * case when p.kind = 'support_heavy' and i <= 2 then 15 else 80 end)::int
    ) as opened_on,
    case
      when p.kind = 'support_heavy' and i <= 3 then 'high'
      when csm.seeded('severity' || p.n || '-' || i) < 0.12 then 'high'
      else 'normal'
    end as severity
  from csm_profile p
  join csm.accounts a on a.id = p.account_id
  cross join csm.settings s
  cross join lateral generate_series(
    1,
    case p.kind
      when 'support_heavy' then 6
      when 'silent' then 0
      when 'declining' then 2
      else floor(csm.seeded('tickets' || p.n) * 4)::int
    end
  ) as i
) tickets;

-- 약 20%는 응답이 없다. 온보딩 중인 고객사와 사용이 거의 없는 고객사도 응답하지 않는다.
insert into csm.nps_responses
select
  p.account_id,
  s.as_of - 10 - floor(csm.seeded('nps_day' || p.n) * 120)::int,
  case p.kind
    when 'steady' then 7 + floor(csm.seeded('nps' || p.n) * 3)::int
    when 'growing' then 8 + floor(csm.seeded('nps' || p.n) * 3)::int
    when 'declining' then 4 + floor(csm.seeded('nps' || p.n) * 4)::int
    when 'support_heavy' then 2 + floor(csm.seeded('nps' || p.n) * 4)::int
    else 6 + floor(csm.seeded('nps' || p.n) * 3)::int
  end
from csm_profile p
cross join csm.settings s
where p.kind not in ('onboarding', 'silent')
  and csm.seeded('nps_reply' || p.n) > 0.2;

-- 최근 6개월 월별 청구서
insert into csm.invoices
select
  a.id,
  due_on,
  a.mrr,
  case
    when p.kind = 'late_payer' and m = 0 then null
    when p.kind = 'late_payer' and m = 1 and csm.seeded('overdue' || p.n) < 0.7 then null
    when p.kind = 'late_payer' then due_on + 12
    when csm.seeded('late' || p.n || '-' || m) < 0.04 then due_on + 5
    else due_on - floor(csm.seeded('paid' || p.n || '-' || m) * 5)::int
  end
from csm.accounts a
join csm_profile p on p.account_id = a.id
cross join csm.settings s
cross join generate_series(0, 5) as m
cross join lateral (
  select (date_trunc('month', s.as_of) + interval '9 days' - make_interval(months => m))::date as due_on
) due
where due_on >= a.contract_start;

commit;

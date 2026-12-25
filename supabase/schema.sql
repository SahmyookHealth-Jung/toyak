-- ToYak v2 — Supabase (PostgreSQL) Initial Schema
-- Run this SQL in Supabase SQL Editor, then run rls.sql to lock down public access.

-- 1. 상품 카탈로그
create table if not exists public.products (
  id text primary key,
  name text not null,
  subtitle text not null,
  category text not null,
  health_tags text[] not null default '{}',
  one_time_price integer not null,
  subscription_price integer not null,
  description text not null,
  key_ingredients text[] not null default '{}',
  rating numeric(2,1) not null default 4.8,
  review_count integer not null default 0,
  badge text,
  created_at timestamptz not null default now()
);

-- 2. 데모 유저 프로필 (세그먼트·A/B 그룹 저장)
create table if not exists public.demo_users (
  user_id text primary key,
  ab_group text not null check (ab_group in ('A', 'B')),
  health_tags text[] not null default '{}',
  utm_source text default 'direct',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. 주문 내역
create table if not exists public.orders (
  id text primary key,
  user_id text not null,
  items jsonb not null,
  subtotal integer not null,
  discount_amount integer not null default 0,
  total_amount integer not null,
  coupon_code text,
  is_subscription boolean not null default false,
  status text not null default 'paid',
  created_at timestamptz not null default now()
);

-- 4. 정기구독 관리
create table if not exists public.subscriptions (
  id text primary key,
  user_id text not null,
  product_id text not null references public.products(id),
  product_name text not null,
  monthly_price integer not null,
  cycle_days integer not null default 30,
  status text not null default 'active' check (status in ('active', 'paused', 'canceled')),
  sub_months integer not null default 3,
  ltv_amount integer not null default 0,
  cancel_reason text,
  retention_offer text,
  next_billing_date date not null default (current_date + interval '14 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. 마테크 이벤트 로그 (GA4/Amplitude와 교차 대조 및 QA 검증용)
create table if not exists public.event_logs (
  id bigserial primary key,
  event_name text not null,
  user_id text not null,
  session_id text not null,
  ab_group text not null,
  page_path text not null,
  properties jsonb not null default '{}'::jsonb,
  qa_warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_event_logs_name_created on public.event_logs (event_name, created_at desc);
create index if not exists idx_event_logs_user on public.event_logs (user_id, created_at desc);

-- 6. CRM 자동화 발송·반응 로그
create table if not exists public.crm_logs (
  id bigserial primary key,
  campaign_id text not null,
  user_id text not null,
  ab_group text not null,
  channel text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'triggered',
  created_at timestamptz not null default now()
);

-- 건기식 상품 6종 시드 (다시 실행하면 문구가 최신 내용으로 갱신된다)
insert into public.products (id, name, subtitle, category, health_tags, one_time_price, subscription_price, description, key_ingredients, rating, review_count, badge)
values
  ('prod_b_complex', '액티브 비타민 B 콤플렉스', '고함량 활력 에너지 포뮬러', '피로·활력', array['fatigue', 'immunity'], 34000, 28900, '바쁜 일상에 필요한 에너지 대사를 돕는 활성형 비타민 B군 8종을 고함량으로 담았습니다.', array['비타민 B1 50mg', '비타민 B12', '판토텐산'], 4.9, 342, 'BEST'),
  ('prod_lutein_eye', '루테인 지아잔틴 알티지', '디지털 화면 피로 눈 건강 집중 케어', '눈 건강', array['eye', 'fatigue'], 39000, 33150, '마리골드꽃에서 얻은 루테인과 지아잔틴으로 노화로 감소할 수 있는 황반 색소 밀도 유지에 도움을 줄 수 있습니다.', array['루테인 20mg', '지아잔틴 4mg', '아스타잔틴'], 4.8, 218, '추천'),
  ('prod_probiotics', '멀티 바이오틱스 100억', '보장균수 100억 장내 밸런스 유산균', '장 건강', array['gut', 'immunity'], 36000, 30600, '프로바이오틱스 17종과 프리바이오틱스를 함께 담아 유익균 증식과 원활한 배변 활동에 도움을 줄 수 있습니다.', array['프로바이오틱스 100억 CFU', '아연 8.5mg'], 4.9, 415, 'BEST'),
  ('prod_magnesium_sleep', '딥슬립 마그네슘 + 테아닌', '긴장을 풀어주는 편안한 저녁 루틴', '수면·스트레스', array['sleep', 'fatigue'], 38000, 32300, '신경과 근육 기능 유지에 필요한 마그네슘에, 스트레스로 인한 긴장 완화에 도움을 줄 수 있는 L-테아닌을 더했습니다.', array['마그네슘 315mg', 'L-테아닌 200mg', '비타민 B6'], 4.8, 189, 'NEW'),
  ('prod_omega3', '초임계 rTG 오메가3 1000', '혈행과 건조한 눈을 함께 챙기는 오메가3', '혈행·눈', array['eye', 'immunity'], 42000, 35700, '저온 초임계 방식으로 추출한 rTG 오메가3로 혈행과 건조한 눈 개선에 도움을 줄 수 있습니다. 비타민 E를 함께 담았습니다.', array['EPA+DHA 1000mg', '비타민 E'], 4.7, 276, null),
  ('prod_vitamin_d', '데일리 비타민 D3 2000IU + 아연', '실내 생활자를 위한 기초 면역 팩', '면역·기초', array['immunity', 'sleep'], 26000, 22100, '햇볕을 쬐는 시간이 부족한 분을 위한 비타민 D3와 정상적인 면역 기능에 필요한 아연을 담았습니다.', array['비타민 D3 2000IU', '아연 10mg'], 4.9, 164, null)
on conflict (id) do update set
  subtitle = excluded.subtitle,
  description = excluded.description;

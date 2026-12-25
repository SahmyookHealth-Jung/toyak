-- ToYak v2 — Row Level Security
-- schema.sql 실행 후 Supabase SQL Editor에서 이 파일 전체를 실행한다. 여러 번 실행해도 안전하다.
--
-- 브라우저에 공개되는 anon 키로 할 수 있는 일을 아래로 제한한다.
--   event_logs, crm_logs              추가(INSERT)만 가능. 조회·수정·삭제 불가
--   products                          조회(SELECT)만 가능
--   demo_users, orders, subscriptions 접근 불가 (앱은 이 데이터를 LocalStorage에 저장한다)
-- 대시보드(Table Editor, SQL Editor)와 service_role 키는 RLS의 영향을 받지 않는다.

begin;

-- 1. RLS 활성화: 정책이 없는 동작은 모두 거부된다.
alter table public.products      enable row level security;
alter table public.demo_users    enable row level security;
alter table public.orders        enable row level security;
alter table public.subscriptions enable row level security;
alter table public.event_logs    enable row level security;
alter table public.crm_logs      enable row level security;

-- 2. 테이블 권한도 필요한 만큼만 남긴다. (RLS가 실수로 꺼져도 막히도록 이중으로 제한)
revoke all on table
  public.products, public.demo_users, public.orders,
  public.subscriptions, public.event_logs, public.crm_logs
from anon, authenticated;

grant select on table public.products to anon, authenticated;
grant insert on table public.event_logs, public.crm_logs to anon, authenticated;
grant usage on sequence public.event_logs_id_seq, public.crm_logs_id_seq to anon, authenticated;

-- 3. 정책
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read"
  on public.products for select
  to anon, authenticated
  using (true);

-- 공개 키로 임의의 데이터를 쌓지 못하도록 이벤트명과 크기를 제한한다.
-- 이벤트를 추가할 때는 docs/TAXONOMY.md, src/lib/types.ts와 함께 이 목록도 갱신한다.
drop policy if exists "event_logs_public_insert" on public.event_logs;
create policy "event_logs_public_insert"
  on public.event_logs for insert
  to anon, authenticated
  with check (
    event_name in (
      'quiz_started', 'quiz_step_completed', 'quiz_completed',
      'view_item', 'select_purchase_type', 'add_to_cart',
      'begin_checkout', 'apply_coupon', 'purchase',
      'subscription_cycle_changed', 'cancel_intent_clicked', 'cancel_reason_selected',
      'retention_offer_accepted', 'subscription_canceled',
      'crm_message_triggered', 'crm_message_clicked'
    )
    and ab_group in ('A', 'B')
    and char_length(user_id) <= 64
    and char_length(session_id) <= 64
    and char_length(page_path) <= 500
    and octet_length(properties::text) <= 10000
    and octet_length(qa_warnings::text) <= 10000
  );

drop policy if exists "crm_logs_public_insert" on public.crm_logs;
create policy "crm_logs_public_insert"
  on public.crm_logs for insert
  to anon, authenticated
  with check (
    campaign_id in ('camp_quiz_nudge', 'camp_cart_ab', 'camp_churn_defense')
    and ab_group in ('A', 'B')
    and channel in ('in_app', 'webhook')
    and status in ('triggered', 'sent', 'skipped', 'failed')
    and char_length(user_id) <= 64
    and octet_length(payload::text) <= 10000
  );

commit;

-- 4. 결과 확인: 6개 테이블 모두 rls_enabled = true여야 하고,
--    policies에는 위에서 만든 정책 3개만 보여야 한다. 다른 정책이 있으면 직접 검토 후 삭제한다.
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  coalesce(string_agg(p.policyname || ' (' || p.cmd || ')', ', '), '-') as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policies p on p.schemaname = n.nspname and p.tablename = c.relname
where n.nspname = 'public' and c.relkind = 'r'
group by c.relname, c.relrowsecurity
order by c.relname;

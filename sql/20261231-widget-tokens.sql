-- 홈 화면 위젯(아이폰 Scriptable · 갤럭시 앱)용 사용자별 읽기 전용 토큰
-- 토큰 원문은 만들 때 한 번만 보여 주고, DB에는 sha256 해시만 저장. 읽기는 Edge Function widget-events(service_role)만.
create table if not exists public.widget_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.widget_tokens enable row level security; -- 정책 없음 = 서비스 역할 전용

create or replace function public.widget_token_create(p_label text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not (select public.is_admin()) then raise exception '권한이 없습니다'; end if;
  -- 사람당 최대 5개(폰 바꿈 대비). 넘으면 가장 오래된 것부터 정리
  delete from public.widget_tokens where id in (
    select id from public.widget_tokens where user_id = (select auth.uid()) order by created_at desc offset 4);
  t := 'mw_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.widget_tokens(user_id, token_hash, label)
    values ((select auth.uid()), encode(extensions.digest(t, 'sha256'), 'hex'), left(p_label, 40));
  return t;
end $$;

create or replace function public.widget_token_revoke_all() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not (select public.is_admin()) then raise exception '권한이 없습니다'; end if;
  delete from public.widget_tokens where user_id = (select auth.uid());
  get diagnostics n = row_count; return n;
end $$;

revoke all on function public.widget_token_create(text), public.widget_token_revoke_all() from public, anon;
grant execute on function public.widget_token_create(text), public.widget_token_revoke_all() to authenticated;

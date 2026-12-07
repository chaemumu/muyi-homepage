-- 재계약 파이프라인 (2026-12-07): 재계약 임박 업체의 연락 결과를 한 줄로 기록
-- result = 통화 | 보류 | 확정. 보류는 next_on(다시 연락할 날)까지 알림에서 뺌, 확정은 알림에서 뺌.
create table if not exists public.renew_calls (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  result text not null check (result in ('통화','보류','확정')),
  memo text,
  next_on date,
  created_by uuid default auth.uid(),
  created_by_name text,
  created_at timestamptz not null default now()
);
create index if not exists renew_calls_company_idx on public.renew_calls (company_id, created_at desc);
alter table public.renew_calls enable row level security;
drop policy if exists renew_calls_admin on public.renew_calls;
create policy renew_calls_admin on public.renew_calls for all to authenticated using (public.is_admin()) with check (public.is_admin());

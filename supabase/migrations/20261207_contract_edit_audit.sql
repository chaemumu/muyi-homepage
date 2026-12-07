-- 계약 정보 수정 기록: 수정 시각·수정자 + 변경 이력(아카이브). 정산 원장(ledger)에는 새 행을 만들지 않음(기존 트리거 ledger_from_contract는 INSERT에서만 생성).
alter table public.contracts add column if not exists updated_at timestamptz, add column if not exists updated_by uuid;

create table if not exists public.contract_history (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  company_id uuid,
  actor uuid,
  changes jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists contract_history_contract on public.contract_history (contract_id, created_at desc);
alter table public.contract_history enable row level security;
drop policy if exists contract_history_read on public.contract_history;
create policy contract_history_read on public.contract_history for select to authenticated using (public.is_admin());

create or replace function public.contracts_audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare k text; ch jsonb := '{}'::jsonb;
begin
  foreach k in array array['kind','paid_at','amount_won','period_months','period_text','renew_due','product','pay_method','tax_invoice','owner_name','memo'] loop
    if to_jsonb(new)->k is distinct from to_jsonb(old)->k then ch := ch || jsonb_build_object(k, jsonb_build_array(to_jsonb(old)->k, to_jsonb(new)->k)); end if;
  end loop;
  if ch <> '{}'::jsonb and auth.uid() is not null then
    new.updated_at := now(); new.updated_by := auth.uid();
    insert into public.contract_history (contract_id, company_id, actor, changes) values (new.id, new.company_id, auth.uid(), ch);
  end if;
  return new;
end $$;
drop trigger if exists contracts_audit on public.contracts;
create trigger contracts_audit before update on public.contracts for each row execute function public.contracts_audit();

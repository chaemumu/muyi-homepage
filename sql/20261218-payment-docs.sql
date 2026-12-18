-- 결제 체크리스트 개편 (2026-12-18)
-- ① 체크리스트 항목 개별 지우기 ② 카드 정보 암호화 저장 + 마스터만 보기 + 열람 기록
-- 실행: https://supabase.com/dashboard/project/pacyhanuwuizcxwoggen/sql/new  (삭제 없음, 추가만)

-- ① 업체별로 지운 체크리스트 항목
alter table public.companies add column if not exists ck_hidden text[] not null default '{}';

-- ② 카드 정보
alter table public.payment_cards add column if not exists cvc text;
alter table public.payment_cards add column if not exists payer_type text check (payer_type in ('법인','개인'));
alter table public.payment_cards add column if not exists last4 text;

-- 암호화 키 보관 (정책 없음 = 일반 로그인으로는 읽을 수 없음, 아래 SECURITY DEFINER 함수만 사용)
create table if not exists public.app_secrets (name text primary key, value text not null);
alter table public.app_secrets enable row level security;
insert into public.app_secrets (name, value)
  select 'card_key', encode(extensions.gen_random_bytes(32), 'hex') on conflict (name) do nothing;

create or replace function public.card_encrypt_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  select value into k from public.app_secrets where name = 'card_key';
  if new.card_number is not null and new.card_number <> '' and new.card_number not like 'enc:%' then
    new.last4 := right(regexp_replace(new.card_number, '\D', '', 'g'), 4);
    new.card_number := 'enc:' || encode(extensions.pgp_sym_encrypt(new.card_number, k), 'base64');
  end if;
  if new.cvc is not null and new.cvc <> '' and new.cvc not like 'enc:%' then
    new.cvc := 'enc:' || encode(extensions.pgp_sym_encrypt(new.cvc, k), 'base64');
  end if;
  return new;
end $$;
drop trigger if exists card_encrypt on public.payment_cards;
create trigger card_encrypt before insert or update on public.payment_cards
  for each row execute function public.card_encrypt_trg();

-- 이미 평문으로 들어간 행이 있으면 암호화 (현재 0건)
update public.payment_cards set card_number = card_number where card_number not like 'enc:%';

-- 열람 기록
create table if not exists public.card_access_log (
  id bigint generated always as identity primary key,
  card_id uuid, company_id uuid, user_id uuid default auth.uid(), at timestamptz default now()
);
alter table public.card_access_log enable row level security;
drop policy if exists "master read card log" on public.card_access_log;
create policy "master read card log" on public.card_access_log for select using ((select public.is_master()));

-- 목록(마스킹): 관리자 누구나
drop function if exists public.masked_cards(uuid);
create function public.masked_cards(p_company uuid)
returns table(id uuid, card_company text, last4 text, installments text, payer_type text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.card_company, c.last4, c.installments, c.payer_type, c.created_at
  from public.payment_cards c where c.company_id = p_company and (select public.is_admin());
$$;

-- 전체 보기: 마스터만, 호출할 때마다 기록
create or replace function public.card_reveal(p_id uuid)
returns table(card_company text, card_number text, expiry text, installments text, cvc text, memo text, payer_type text)
language plpgsql security definer set search_path = '' as $$
declare k text; r public.payment_cards;
begin
  if not (select public.is_master()) then raise exception '마스터만 볼 수 있습니다'; end if;
  select value into k from public.app_secrets where name = 'card_key';
  select * into r from public.payment_cards where id = p_id;
  if not found then raise exception '카드 정보가 없습니다'; end if;
  insert into public.card_access_log (card_id, company_id) values (r.id, r.company_id);
  return query select r.card_company,
    case when r.card_number like 'enc:%' then extensions.pgp_sym_decrypt(decode(substr(r.card_number, 5), 'base64'), k) else r.card_number end,
    r.expiry, r.installments,
    case when r.cvc like 'enc:%' then extensions.pgp_sym_decrypt(decode(substr(r.cvc, 5), 'base64'), k) else r.cvc end,
    r.memo, r.payer_type;
end $$;
revoke all on function public.card_reveal(uuid) from public, anon;
grant execute on function public.card_reveal(uuid) to authenticated;

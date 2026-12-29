-- 계정 보관함 (마스터 전용): 외부 서비스 아이디·비밀번호를 암호화해 저장
-- 카드 정보(20261218-payment-docs.sql)와 같은 방식: app_secrets 'card_key' + pgp_sym_encrypt
-- 소유자가 SQL Editor에서 실행: https://supabase.com/dashboard/project/pacyhanuwuizcxwoggen/sql/new

create table if not exists public.vault_accounts (
  id uuid primary key default gen_random_uuid(),
  category text not null default '기타',
  name text not null,
  url text,
  username text,        -- 저장 시 'enc:' 암호문으로 바뀜
  password text,        -- 저장 시 'enc:' 암호문으로 바뀜
  extra text,           -- 추가 항목 JSON [{"label":"FTP 비밀번호","value":"…"}], 저장 시 암호화
  memo text,
  owner text,           -- 사용하는 담당자(표시용)
  verified_at date,     -- 마지막으로 로그인되는 걸 확인한 날
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table public.vault_accounts enable row level security;
drop policy if exists "master all vault" on public.vault_accounts;
create policy "master all vault" on public.vault_accounts for all
  using ((select public.is_master())) with check ((select public.is_master()));
-- 삭제도 마스터만 (위 정책이 이미 마스터 전용이라 RESTRICTIVE로 한 번 더)
drop policy if exists "master delete vault" on public.vault_accounts;
create policy "master delete vault" on public.vault_accounts as restrictive for delete using ((select public.is_master()));

create or replace function public.vault_encrypt_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  select value into k from public.app_secrets where name = 'card_key';
  if new.username is not null and new.username <> '' and new.username not like 'enc:%' then
    new.username := 'enc:' || encode(extensions.pgp_sym_encrypt(new.username, k), 'base64'); end if;
  if new.password is not null and new.password <> '' and new.password not like 'enc:%' then
    new.password := 'enc:' || encode(extensions.pgp_sym_encrypt(new.password, k), 'base64'); end if;
  if new.extra is not null and new.extra <> '' and new.extra not like 'enc:%' then
    new.extra := 'enc:' || encode(extensions.pgp_sym_encrypt(new.extra, k), 'base64'); end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists vault_encrypt on public.vault_accounts;
create trigger vault_encrypt before insert or update on public.vault_accounts
  for each row execute function public.vault_encrypt_trg();

-- 열람 기록
create table if not exists public.vault_access_log (
  id bigint generated always as identity primary key,
  vault_id uuid, user_id uuid default auth.uid(), at timestamptz default now()
);
alter table public.vault_access_log enable row level security;
drop policy if exists "master read vault log" on public.vault_access_log;
create policy "master read vault log" on public.vault_access_log for select using ((select public.is_master()));

-- 값 보기/복사: 마스터만, 호출할 때마다 기록
create or replace function public.vault_reveal(p_id uuid)
returns table(username text, password text, extra text)
language plpgsql security definer set search_path = '' as $$
declare k text; r public.vault_accounts;
begin
  if not (select public.is_master()) then raise exception '마스터만 볼 수 있습니다'; end if;
  select value into k from public.app_secrets where name = 'card_key';
  select * into r from public.vault_accounts where id = p_id;
  if not found then raise exception '계정 정보가 없습니다'; end if;
  insert into public.vault_access_log (vault_id) values (r.id);
  return query select
    case when r.username like 'enc:%' then extensions.pgp_sym_decrypt(decode(substr(r.username, 5), 'base64'), k) else r.username end,
    case when r.password like 'enc:%' then extensions.pgp_sym_decrypt(decode(substr(r.password, 5), 'base64'), k) else r.password end,
    case when r.extra like 'enc:%' then extensions.pgp_sym_decrypt(decode(substr(r.extra, 5), 'base64'), k) else r.extra end;
end $$;
revoke all on function public.vault_reveal(uuid) from public, anon;
grant execute on function public.vault_reveal(uuid) to authenticated;

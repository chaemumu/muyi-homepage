-- 뉴스레터 구독자 (2026-12-17~): 이메일 광고성 정보 수신 동의 명단
-- 정보통신망법 50조: 사전 동의 증빙(언제·어디서·어떤 경로) · 수신거부 즉시 반영 · 2년마다 수신동의 재확인
-- 들어오는 길: ① contacts 저장 시 meta.consents.newsletter = true 이고 이메일이 있으면 트리거가 자동 등록
--             ② 문의함 > 업무 > 뉴스레터에서 직접 추가(동의 경로 메모 필수)
-- 이메일은 소문자로 저장, 한 이메일 = 한 줄. 수신거부 후 새로 동의하면 같은 줄을 다시 구독 중으로 되돌림

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and email like '%@%'),
  name text,
  company text,
  phone text,
  source text not null default 'manual',            -- expo-event · local-business-diagnosis · manual …
  contact_id uuid references public.contacts(id) on delete set null,
  consented_at timestamptz not null default now(),   -- 수신 동의 시각 (증빙)
  consent_note text,                                 -- 동의 경로 (예: 박람회 신청서 뉴스레터 수신 동의)
  reconfirmed_at timestamptz,                        -- 2년 주기 수신동의 재확인 안내 시각
  unsubscribed_at timestamptz,                       -- 수신거부 시각 (null = 구독 중)
  unsub_reason text,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists newsletter_subscribers_active_idx on public.newsletter_subscribers (consented_at desc) where unsubscribed_at is null;

alter table public.newsletter_subscribers enable row level security;
drop policy if exists newsletter_subscribers_admin on public.newsletter_subscribers;
create policy newsletter_subscribers_admin on public.newsletter_subscribers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 문의(contacts) 저장 시 뉴스레터 동의가 있으면 자동 등록. 어떤 오류가 나도 문의 저장은 막지 않는다.
create or replace function public.newsletter_from_contact() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(btrim(coalesce(new.email, '')));
  v_at timestamptz;
begin
  if v_email = '' or v_email not like '%@%' then return new; end if;
  if coalesce(new.meta->'consents'->>'newsletter', '') <> 'true' then return new; end if;
  begin
    v_at := (new.meta->'consents'->>'consented_at')::timestamptz;
  exception when others then v_at := null;
  end;
  insert into public.newsletter_subscribers (email, name, company, phone, source, contact_id, consented_at, consent_note)
  values (v_email, new.name, new.meta->>'org', new.phone, coalesce(new.source, 'contact'), new.id,
          coalesce(v_at, new.created_at, now()), '신청서 뉴스레터 수신 동의 (' || coalesce(new.source, 'contact') || ')')
  on conflict (email) do update set
    name = coalesce(excluded.name, newsletter_subscribers.name),
    company = coalesce(excluded.company, newsletter_subscribers.company),
    phone = coalesce(excluded.phone, newsletter_subscribers.phone),
    source = excluded.source,
    contact_id = excluded.contact_id,
    consented_at = excluded.consented_at,
    consent_note = excluded.consent_note,
    unsubscribed_at = null,
    unsub_reason = null,
    updated_at = now();
  return new;
exception when others then
  raise warning 'newsletter_from_contact: %', sqlerrm;
  return new;
end $$;

drop trigger if exists contacts_newsletter on public.contacts;
create trigger contacts_newsletter after insert on public.contacts
  for each row execute function public.newsletter_from_contact();

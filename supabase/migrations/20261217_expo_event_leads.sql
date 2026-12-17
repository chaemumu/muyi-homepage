-- 박람회 이벤트(/expo-event 인스타그램 홍보 지원 프로그램) 신청 → 가망 업체 자동 등록
-- contacts(source='expo-event') insert 시 companies 가망 1건 생성 (lead_source='expo-event')
-- 가망 업체 > [박람회 이벤트] 탭에 쌓임. 문의함(contacts)·알림·메일은 그대로.
-- 실패해도 문의 접수(contact 함수의 contacts insert)는 막지 않는다.

create or replace function public.lead_from_expo_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  m  jsonb := coalesce(new.meta, '{}'::jsonb);
  nm text;
  hs text;
begin
  if new.source is distinct from 'expo-event' then return new; end if;
  begin
    if exists (select 1 from companies where contact_id = new.id) then return new; end if;

    nm := coalesce(nullif(btrim(m->>'org'), ''), nullif(btrim(new.name), ''), '박람회 이벤트 신청');
    select string_agg('#' || regexp_replace(btrim(h), '^#', ''), ' ')
      into hs
      from jsonb_array_elements_text(case when jsonb_typeof(m->'hashtags') = 'array' then m->'hashtags' else '[]'::jsonb end) h
     where btrim(h) <> '';

    insert into companies (name, name_key, phone, email, rep_name, stage, lead_source, tags, notes, contact_id)
    values (
      nm,
      lower(regexp_replace(nm, '[[:space:]()（）\[\]·.,''"]', '', 'g')),  -- crm-companies.js keyOf 와 같은 규칙
      new.phone, new.email, new.name,
      '가망', 'expo-event',
      array_remove(array['박람회 이벤트', nullif(btrim(m->>'expo'), '')], null),
      concat_ws(E'\n',
        '인스타그램: ' || coalesce(nullif(m->>'instagram', ''), '—'),
        '해시태그: ' || coalesce(hs, '—'),
        '뉴스레터 수신: ' || case when (m->'consents'->>'newsletter') = 'true' then '동의' else '미동의' end,
        nullif(btrim(new.message), '')),
      new.id);
  exception when others then
    raise warning 'lead_from_expo_event(%) failed: %', new.id, sqlerrm;
  end;
  return new;
end $$;

revoke all on function public.lead_from_expo_event() from public, anon, authenticated;

drop trigger if exists contacts_expo_event_lead on public.contacts;
create trigger contacts_expo_event_lead
  after insert on public.contacts
  for each row when (new.source = 'expo-event')
  execute function public.lead_from_expo_event();

-- 이미 들어온 신청 옮기기 (없으면 0건)
insert into companies (name, name_key, phone, email, rep_name, stage, lead_source, tags, notes, contact_id)
select
  x.nm,
  lower(regexp_replace(x.nm, '[[:space:]()（）\[\]·.,''"]', '', 'g')),
  c.phone, c.email, c.name, '가망', 'expo-event',
  array_remove(array['박람회 이벤트', nullif(btrim(c.meta->>'expo'), '')], null),
  concat_ws(E'\n',
    '인스타그램: ' || coalesce(nullif(c.meta->>'instagram', ''), '—'),
    '뉴스레터 수신: ' || case when (c.meta->'consents'->>'newsletter') = 'true' then '동의' else '미동의' end,
    nullif(btrim(c.message), '')),
  c.id
from contacts c
cross join lateral (select coalesce(nullif(btrim(c.meta->>'org'), ''), nullif(btrim(c.name), ''), '박람회 이벤트 신청') as nm) x
where c.source = 'expo-event'
  and not exists (select 1 from companies co where co.contact_id = c.id);

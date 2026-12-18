-- 박람회 이벤트 계정 진단 신청(/expo-event, source='expo-diagnosis')도 가망 업체로 등록 (2026-12-18)
-- · 한 참가사 = 가망 1건: 같은 박람회 회차 + 같은 연락처(숫자만 비교)의 expo-event 가망이 있으면
--   새로 만들지 않고 그 가망에 태그('진단'|'홍보')를 붙이고 메모를 이어 쓴다.
-- · 새 가망 태그: ['박람회 이벤트', <박람회 회차>, '진단'|'홍보']
-- · 실패해도 문의 접수(contact 함수의 contacts insert)는 막지 않는다.

create or replace function public.lead_from_expo_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  m     jsonb := coalesce(new.meta, '{}'::jsonb);
  d     jsonb := coalesce(new.meta->'diag', '{}'::jsonb);
  kind  text  := case when new.source = 'expo-diagnosis' then '진단' else '홍보' end;
  ex    text  := nullif(btrim(new.meta->>'expo'), '');
  ph    text  := regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');
  nm    text;
  hs    text;
  body  text;
  cid   uuid;
begin
  if new.source is distinct from 'expo-event' and new.source is distinct from 'expo-diagnosis' then return new; end if;
  begin
    if exists (select 1 from companies where contact_id = new.id) then return new; end if;

    if kind = '진단' then
      body := concat_ws(E'\n',
        '[진단 신청]',
        '진단 종류: ' || coalesce((
          select string_agg(case t when 'place' then '네이버 플레이스' when 'insta' then '인스타그램' else t end, ', ')
            from jsonb_array_elements_text(case when jsonb_typeof(d->'types') = 'array' then d->'types' else '[]'::jsonb end) t), '—'),
        '플레이스: ' || coalesce(nullif(m->>'place_url', ''), '—'),
        '인스타그램: ' || coalesce(nullif(m->>'instagram', ''), '—'),
        '운영 목표: ' || coalesce(nullif(d->>'goal', ''), '—'),
        '현재 고민: ' || coalesce((
          select string_agg(x, ', ')
            from jsonb_array_elements_text(case when jsonb_typeof(d->'concerns') = 'array' then d->'concerns' else '[]'::jsonb end) x), '—'),
        '운영 방식: ' || coalesce(nullif(d->>'ops', ''), '—'),
        '월 예산: ' || coalesce(nullif(d->>'budget', ''), nullif(m->>'budget', ''), '—'));
    else
      select string_agg('#' || regexp_replace(btrim(h), '^#', ''), ' ')
        into hs
        from jsonb_array_elements_text(case when jsonb_typeof(m->'hashtags') = 'array' then m->'hashtags' else '[]'::jsonb end) h
       where btrim(h) <> '';
      body := concat_ws(E'\n',
        '[홍보 신청]',
        '인스타그램: ' || coalesce(nullif(m->>'instagram', ''), '—'),
        '해시태그: ' || coalesce(hs, '—'),
        nullif(btrim(new.message), ''));
    end if;

    -- 같은 참가사의 다른 프로그램 신청이면 기존 가망에 합친다
    if ph <> '' and ex is not null then
      select id into cid
        from companies
       where lead_source = 'expo-event'
         and coalesce(archived, false) = false
         and regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = ph
         and ex = any(tags)
       order by created_at desc
       limit 1;
    end if;

    if cid is not null then
      update companies
         set tags  = case when kind = any(tags) then tags else tags || kind end,
             notes = concat_ws(E'\n\n', nullif(notes, ''), body),
             email = coalesce(nullif(email, ''), new.email)
       where id = cid;
      return new;
    end if;

    nm := coalesce(nullif(btrim(m->>'org'), ''), nullif(btrim(new.name), ''), '박람회 이벤트 신청');
    insert into companies (name, name_key, phone, email, rep_name, stage, lead_source, tags, notes, contact_id)
    values (
      nm,
      lower(regexp_replace(nm, '[[:space:]()（）\[\]·.,''"]', '', 'g')),
      new.phone, new.email, new.name,
      '가망', 'expo-event',
      array_remove(array['박람회 이벤트', ex, kind], null),
      concat_ws(E'\n',
        '뉴스레터 수신: ' || case when (m->'consents'->>'newsletter') = 'true' then '동의' else '미동의' end,
        body),
      new.id);
  exception when others then
    raise warning 'lead_from_expo_event(%) failed: %', new.id, sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists contacts_expo_event_lead on public.contacts;
create trigger contacts_expo_event_lead
  after insert on public.contacts
  for each row when (new.source in ('expo-event', 'expo-diagnosis'))
  execute function public.lead_from_expo_event();

-- 이미 쌓인 홍보 신청 가망에 '홍보' 태그
update companies
   set tags = tags || '홍보'::text
 where lead_source = 'expo-event'
   and not ('홍보' = any(tags))
   and not ('진단' = any(tags));

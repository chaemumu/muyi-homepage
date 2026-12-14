-- 중복 업체 3쌍 합치기 (2026-12-14, PR claude/merge-dup-companies)
--   11/12 가져오기 때 노션·엑셀에서 같은 업체가 두 번 들어감. 남길 쪽 = 매월 모집일·체험단 회차가 있는 업체(캘린더에 나오는 쪽)
--   ⓐ 복호두 첨단점        44368372-eb68-4069-8fe6-832204bbf3b9  ← 복호두 광주첨단점 68a40dfd-ad7e-40bb-ba85-d115756f5fff
--   ⓑ 복호두 일산킨텍스(A) e2aaad49-30c2-473a-9c64-6eacff4d72d9  ← 복호두 일산킨텍스(B) d6e957ad-4d9e-4f94-8e5d-28311fe1d81f
--   ⓒ 옥미정               f2aa5dfa-9b7e-4c32-8f26-98af357e019f  ← 옥미정 통진점 c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e (같은 곳 — 사용자 확인 2026-12-14)
--      · 통진점의 체험단 회차(rounds 36줄, 1~28회차 옛 번호 · 모집일 없음)와 가이드라인 1개는 옮기지 않고 보관한 통진점에 그대로 둠
--        → 옮기면 북마크 다음 회차 기본값(명단 있는 마지막 회차 + 1)과 발표 도우미가 쓰는 최신 가이드라인이 바뀜
--      · 계약 3 · 실행 항목 8 · 업체 기록 1은 옥미정으로 옮김 + 옥미정에 비어 있는 최근 결제일·재계약일·매장 연락처는 통진점 값으로 채움
-- 실행: 소유자가 Supabase SQL Editor에서 ①→②→③→④ 순서로. ③은 한 번에(begin~commit) 실행 — 중간에 오류 나면 전부 취소됨
-- 영향
--   · 중복 쪽(광주첨단점·킨텍스 B)에 연결된 행을 전부 남길 쪽으로 옮김 — companies를 참조하는 모든 칸(FK)을 자동으로 찾아서 옮김
--   · 겹치는 행 3개 삭제(②에 백업):
--       계약 497b2663…(광주첨단점 26-04-28 99만, 첨단점이 12/3에 등록한 f555afe2…와 같은 계약)
--       계약 1f19658e…(킨텍스 A 26-05-13 99만, 가져오기 때 들어간 빈 줄 — 12/7 재계약 등록한 2d1ee063…를 남김)
--       실행 항목 9e6a9c0e…(킨텍스 A SEO 0/1, 노션 — 엑셀 쪽 SEO 1/1 e52abdbc…를 남김)
--   · 중복 업체 행은 지우지 않고 보관(archived) + 계약종료 + 이름에 '(중복·합침)' → 캘린더·사이드·목록에서 빠짐. 되돌리기 쉬움
--   · 남길 업체 total_paid_won = 옮긴 뒤 계약 금액 합계로 다시 계산, 업체 기록에 '중복 업체 합침' 한 줄
--   · camp_tasks·cal_marks·rounds 회차 번호·캘린더 규칙은 바꾸지 않음(광주첨단점·킨텍스 B엔 회차·일정 0개, 통진점 옛 회차는 안 옮김)

-- ① 확인 (읽기만) ─────────────────────────────────────────────
-- 1-1. 두 쌍의 업체 행 (6개 칸만)
select id, name, stage, run_status, recruit_days, address, phone, total_paid_won, archived
  from public.companies
 where id in ('44368372-eb68-4069-8fe6-832204bbf3b9','68a40dfd-ad7e-40bb-ba85-d115756f5fff',
              'e2aaad49-30c2-473a-9c64-6eacff4d72d9','d6e957ad-4d9e-4f94-8e5d-28311fe1d81f',
              'f2aa5dfa-9b7e-4c32-8f26-98af357e019f','c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e')
 order by name, created_at;

-- 1-2. companies를 참조하는 모든 칸에서 업체별 행 수 (직원 화면에 안 보이는 표까지 포함)
--      예상: 광주첨단점 contracts 1 · deliverables 1 / 킨텍스 B contracts 2 · deliverables 7 · company_events 5
--            / 통진점 contracts 3 · deliverables 8 · company_events 1 · rounds 36 · guidelines 1(rounds·guidelines는 안 옮김), 그 밖 0
select fk.tbl, fk.col, ids.id as company_id,
       (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s where %I = %L', fk.tbl, fk.col, ids.id), false, true, '')))[1]::text::int as n
  from (select c.conrelid::regclass::text as tbl, a.attname as col
          from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
         where c.contype = 'f' and c.confrelid = 'public.companies'::regclass) fk
 cross join (values ('44368372-eb68-4069-8fe6-832204bbf3b9'),('68a40dfd-ad7e-40bb-ba85-d115756f5fff'),
                    ('e2aaad49-30c2-473a-9c64-6eacff4d72d9'),('d6e957ad-4d9e-4f94-8e5d-28311fe1d81f'),
                    ('f2aa5dfa-9b7e-4c32-8f26-98af357e019f'),('c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e')) ids(id)
 order by fk.tbl, ids.id;

-- 1-3. 지울 계약 2개를 참조하는 행이 없는지 (contracts를 참조하는 모든 칸 — 매출 원장 ledger 포함) — 전부 0이어야 함
--      0이 아닌 줄이 있으면 ③을 실행하지 말고 결과를 알려주세요(매출 원장 중복 정리를 따로 정해야 함)
select fk.tbl, fk.col,
       (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s where %I in (%L, %L)', fk.tbl, fk.col,
         '497b2663-76ab-46ad-a74b-fb8447579afc', '1f19658e-d293-4318-a3c9-d01f2988dd0a'), false, true, '')))[1]::text::int as n
  from (select c.conrelid::regclass::text as tbl, a.attname as col
          from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
         where c.contype = 'f' and c.confrelid = 'public.contracts'::regclass) fk;

-- 1-4. 지울 행 3개가 맞는지 (각 1줄)
select 'contracts' t, id, company_id, kind, paid_at::text, amount_won::text from public.contracts
 where id in ('497b2663-76ab-46ad-a74b-fb8447579afc','1f19658e-d293-4318-a3c9-d01f2988dd0a')
union all
select 'deliverables', id, company_id, item, done::text, planned::text from public.deliverables
 where id = '9e6a9c0e-b706-46fa-9d67-a5d2163e04ce';

-- 1-5. crm_settings 값에 중복 업체 id가 들어 있는지 (있으면 알려주세요 — 0줄이 정상, 'side:…' 키는 더 안 씀)
select key from public.crm_settings
 where value::text like '%68a40dfd-ad7e-40bb-ba85-d115756f5fff%' or value::text like '%d6e957ad-4d9e-4f94-8e5d-28311fe1d81f%' or value::text like '%c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e%'
    or key in ('side:68a40dfd-ad7e-40bb-ba85-d115756f5fff', 'side:d6e957ad-4d9e-4f94-8e5d-28311fe1d81f', 'side:c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e');

-- ② 백업 ──────────────────────────────────────────────────────
-- 아래 결과(한 칸 JSON)를 복사해 backups/merge-duplicate-companies-20261214.json 으로 보관
-- ※ 저장소가 공개라 연락처가 든 이 파일은 커밋하지 말고 소유자 PC에만 보관
select jsonb_build_object(
  'companies',      (select jsonb_agg(to_jsonb(c)) from public.companies c where id in ('44368372-eb68-4069-8fe6-832204bbf3b9','68a40dfd-ad7e-40bb-ba85-d115756f5fff','e2aaad49-30c2-473a-9c64-6eacff4d72d9','d6e957ad-4d9e-4f94-8e5d-28311fe1d81f','f2aa5dfa-9b7e-4c32-8f26-98af357e019f','c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e')),
  'contracts',      (select jsonb_agg(to_jsonb(x)) from public.contracts x where company_id in ('44368372-eb68-4069-8fe6-832204bbf3b9','68a40dfd-ad7e-40bb-ba85-d115756f5fff','e2aaad49-30c2-473a-9c64-6eacff4d72d9','d6e957ad-4d9e-4f94-8e5d-28311fe1d81f','f2aa5dfa-9b7e-4c32-8f26-98af357e019f','c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e')),
  'deliverables',   (select jsonb_agg(to_jsonb(x)) from public.deliverables x where company_id in ('44368372-eb68-4069-8fe6-832204bbf3b9','68a40dfd-ad7e-40bb-ba85-d115756f5fff','e2aaad49-30c2-473a-9c64-6eacff4d72d9','d6e957ad-4d9e-4f94-8e5d-28311fe1d81f','f2aa5dfa-9b7e-4c32-8f26-98af357e019f','c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e')),
  'company_events', (select jsonb_agg(to_jsonb(x)) from public.company_events x where company_id in ('68a40dfd-ad7e-40bb-ba85-d115756f5fff','d6e957ad-4d9e-4f94-8e5d-28311fe1d81f','c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e'))
) as backup;

-- ③ 실행 ──────────────────────────────────────────────────────
begin;

-- 3-1. 겹치는 행 3개 삭제 (업체 id까지 맞을 때만)
delete from public.contracts    where id = '497b2663-76ab-46ad-a74b-fb8447579afc' and company_id = '68a40dfd-ad7e-40bb-ba85-d115756f5fff';
delete from public.contracts    where id = '1f19658e-d293-4318-a3c9-d01f2988dd0a' and company_id = 'e2aaad49-30c2-473a-9c64-6eacff4d72d9';
delete from public.deliverables where id = '9e6a9c0e-b706-46fa-9d67-a5d2163e04ce' and company_id = 'e2aaad49-30c2-473a-9c64-6eacff4d72d9';

-- 3-2. 중복 쪽에 연결된 행을 전부 남길 쪽으로 옮기고, 중복 업체는 보관
do $$
declare
  -- [남길 업체, 중복 업체, 옮기지 않을 표(쉼표, 없으면 '')]
  pairs text[][] := array[
    array['44368372-eb68-4069-8fe6-832204bbf3b9', '68a40dfd-ad7e-40bb-ba85-d115756f5fff', ''],                  -- 첨단점 ← 광주첨단점
    array['e2aaad49-30c2-473a-9c64-6eacff4d72d9', 'd6e957ad-4d9e-4f94-8e5d-28311fe1d81f', ''],                  -- 킨텍스 A ← 킨텍스 B
    array['f2aa5dfa-9b7e-4c32-8f26-98af357e019f', 'c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e', 'rounds,guidelines']  -- 옥미정 ← 통진점 (옛 회차·가이드라인은 통진점에 보관)
  ];
  i int; keep uuid; dup uuid; dname text; skip_t text[]; fk record; n int; left_n int;
begin
  for i in 1 .. array_length(pairs, 1) loop
    keep := pairs[i][1]::uuid; dup := pairs[i][2]::uuid; skip_t := string_to_array(nullif(pairs[i][3], ''), ',');
    select name into dname from public.companies where id = dup;
    if dname is null or not exists (select 1 from public.companies where id = keep) then
      raise exception '업체가 없습니다: % / %', keep, dup;
    end if;
    for fk in select c.conrelid::regclass::text as tbl, a.attname as col
                from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
               where c.contype = 'f' and c.confrelid = 'public.companies'::regclass
                 and not (c.conrelid::regclass::text = any (coalesce(skip_t, '{}')) or replace(c.conrelid::regclass::text, 'public.', '') = any (coalesce(skip_t, '{}'))) loop
      execute format('update %s set %I = $1 where %I = $2', fk.tbl, fk.col, fk.col) using keep, dup;
      get diagnostics n = row_count;
      if n > 0 then raise notice '% → %: %.% %행 옮김', dname, keep, fk.tbl, fk.col, n; end if;
    end loop;
    -- 옮긴 뒤 중복 쪽에 남은 행이 없어야 함 (일부러 안 옮긴 표 제외)
    for fk in select c.conrelid::regclass::text as tbl, a.attname as col
                from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
               where c.contype = 'f' and c.confrelid = 'public.companies'::regclass
                 and not (c.conrelid::regclass::text = any (coalesce(skip_t, '{}')) or replace(c.conrelid::regclass::text, 'public.', '') = any (coalesce(skip_t, '{}'))) loop
      execute format('select count(*) from %s where %I = $1', fk.tbl, fk.col) into left_n using dup;
      if left_n > 0 then raise exception '%.%에 % 행이 남음 — 취소', fk.tbl, fk.col, left_n; end if;
    end loop;
    -- 남길 업체: 결제 합계 다시 계산 · 비어 있는 최근 결제일·재계약일·매장 연락처는 중복 쪽 값으로 · 업체 기록 한 줄
    update public.companies k
       set total_paid_won = coalesce((select sum(amount_won) from public.contracts where company_id = keep), 0),
           last_paid_at = coalesce(k.last_paid_at, d.last_paid_at),
           next_renew_due = coalesce(k.next_renew_due, d.next_renew_due),
           store_phone = coalesce(k.store_phone, d.store_phone),
           notes = case when d.notes is not null and coalesce(k.notes, '') not like '%' || d.notes || '%'
                        then concat_ws(E'\n', k.notes, d.notes) else k.notes end
      from public.companies d
     where k.id = keep and d.id = dup;
    insert into public.company_events (company_id, kind, body)
    values (keep, 'system', format('중복 업체 합침: %s (%s)의 계약·실행 항목·기록을 이 업체로 옮김%s (2026-12-14)', dname, dup,
            case when skip_t is null then '' else ' · 옛 ' || array_to_string(skip_t, '·') || '는 그 업체에 보관' end));
    -- 중복 업체: 지우지 않고 보관
    update public.companies
       set archived = true, run_status = '계약종료', name = name || ' (중복·합침)'
     where id = dup;
  end loop;
end $$;

commit;

-- ④ 결과 확인 (읽기만) ─────────────────────────────────────────
-- 남길 업체 계약·실행 항목 — 첨단점: 계약 5 · 실행 항목 7(SEO 1/1 포함) / 킨텍스: 계약 2(25-05-02 신규, 26-05-13 재계약) · 실행 항목 7
--                            / 옥미정: 계약 3 · 실행 항목 8 · 매월 28일 그대로 · 결제 합계 4,752,000
select c.name, (select count(*) from public.contracts x where x.company_id = c.id) as 계약,
       (select count(*) from public.deliverables x where x.company_id = c.id) as 실행항목,
       c.total_paid_won, c.recruit_days, c.run_status
  from public.companies c
 where c.id in ('44368372-eb68-4069-8fe6-832204bbf3b9','e2aaad49-30c2-473a-9c64-6eacff4d72d9','f2aa5dfa-9b7e-4c32-8f26-98af357e019f');
-- 중복 업체: archived = true · 계약종료 · 이름 '(중복·합침)'
select id, name, archived, run_status from public.companies
 where id in ('68a40dfd-ad7e-40bb-ba85-d115756f5fff','d6e957ad-4d9e-4f94-8e5d-28311fe1d81f','c6e3d2e3-9eab-4057-91d4-4cfd1efbcc0e');

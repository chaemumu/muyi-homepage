-- 아화: 가짜 계약 1건 삭제 + 실행 항목을 종류마다 한 줄로 정리 (2026-12-14, PR claude/merge-dup-companies)
--   업체 dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08
--   원인: 11/12 가져오기 때 '업체현황 › 대행사 현황' 시트의 1차 작업이 계약(26-11-06 신규, 금액·기간 없음)으로 들어감
--         → 이 줄이 '최근 계약'이 돼 최근 결제일이 26-11-06으로 보이고, 노션·대행사 시트 실행 항목이 더해져 사이드 수량이 틀림(영수증 6/60, 기자단 21/45)
--   맞는 수량(사용자 확인 2026-12-14): 영수증 0/40 · 기자단 0/30 · 인스타 0.5/1 · SEO 1/1
-- 실행: 소유자가 Supabase SQL Editor에서 ①→②→③→④ 순서로. ③은 한 번에(begin~commit)
-- 영향: contracts 1행 삭제 · deliverables 2행 삭제 + 4행 수정 · companies.last_paid_at 1칸 · 업체 기록 1줄. 작업 기록(work_logs)·회차·캘린더 안 건드림

-- ① 확인 (읽기만) ─────────────────────────────────────────────
-- 1-1. 계약 2건 — 42f3d435…(25-12-23, 158.4만, 남김) / 27a8a993…(26-11-06, 금액 없음, 지움)
select id, kind, paid_at, amount_won, period_months, renew_due, owner_name, memo
  from public.contracts where company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08' order by paid_at;
-- 1-2. 실행 항목 6줄
select id, item, contract_id, done, planned
  from public.deliverables where company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08' order by item;
-- 1-3. 지울 계약(27a8a993…)을 참조하는 행 — deliverables 2만 나와야 함(③에서 먼저 옮김). 그 밖(매출 원장 등)이 0이 아니면 ③ 실행하지 말고 알려주세요
select fk.tbl, fk.col,
       (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s where %I = %L', fk.tbl, fk.col,
         '27a8a993-8931-4d0c-8d8c-3dcde4a18a4b'), false, true, '')))[1]::text::int as n
  from (select c.conrelid::regclass::text as tbl, a.attname as col
          from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
         where c.contype = 'f' and c.confrelid = 'public.contracts'::regclass) fk;

-- ② 백업 ──────────────────────────────────────────────────────
-- 결과(한 칸 JSON)를 복사해 backups/fix-ahwa-20261214.json 으로 소유자 PC에 보관(공개 저장소라 커밋하지 말 것)
select jsonb_build_object(
  'company',      (select to_jsonb(c) from public.companies c where id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08'),
  'contracts',    (select jsonb_agg(to_jsonb(x)) from public.contracts x where company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08'),
  'deliverables', (select jsonb_agg(to_jsonb(x)) from public.deliverables x where company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08')
) as backup;

-- ③ 실행 ──────────────────────────────────────────────────────
begin;

-- 3-1. 남길 4줄: 맞는 수량으로 · 실제 계약(42f3d435…)에 연결
update public.deliverables set done = 0,   planned = 40, contract_id = '42f3d435-85fa-4cdb-9075-3c3ee91ce64a'
 where id = '0bbd7c51-7d61-4f03-80fd-74d05d534853' and company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08'; -- 영수증 리뷰
update public.deliverables set done = 0,   planned = 30, contract_id = '42f3d435-85fa-4cdb-9075-3c3ee91ce64a'
 where id = 'bd55ba54-1ccf-4c83-90f8-83ecca32d9f9' and company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08'; -- 기자단
update public.deliverables set done = 0.5, planned = 1,  contract_id = '42f3d435-85fa-4cdb-9075-3c3ee91ce64a'
 where id = '8bfeaee7-beee-451a-bc8f-c1859785ceee' and company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08'; -- 인스타
update public.deliverables set done = 1,   planned = 1,  contract_id = '42f3d435-85fa-4cdb-9075-3c3ee91ce64a'
 where id = '0fe145ee-6a56-4808-b146-75ef7ea2fc17' and company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08'; -- SEO

-- 3-2. 겹치는 노션 줄 2개 삭제 (영수증 0/20, 기자단 0/15)
delete from public.deliverables
 where id in ('3986edfd-5e5c-448a-b80f-e58cc25ab0b8', 'a91abbf3-5258-4ef9-a895-c1b3feddd5d1')
   and company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08';

-- 3-3. 가짜 계약 삭제 (금액 없을 때만) · 최근 결제일 되돌림
delete from public.contracts
 where id = '27a8a993-8931-4d0c-8d8c-3dcde4a18a4b' and company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08' and amount_won is null;
update public.companies set last_paid_at = '2025-12-23' where id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08';

insert into public.company_events (company_id, kind, body)
values ('dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08', 'system',
        '데이터 정리: 가져오기 때 계약으로 잘못 들어간 26-11-06 1차 작업(대행사 현황) 삭제 · 실행 항목 종류마다 한 줄(영수증 0/40 · 기자단 0/30 · 인스타 0.5/1 · SEO 1/1, 25-12-23 계약) (2026-12-14)');

commit;

-- ④ 결과 확인 (읽기만) ─────────────────────────────────────────
-- 계약 1건(25-12-23) · 실행 항목 4줄(전부 42f3d435…) · 최근 결제일 2025-12-23 · 재계약일 2026-12-23
select (select count(*) from public.contracts where company_id = c.id) as 계약, c.last_paid_at, c.next_renew_due, c.total_paid_won
  from public.companies c where c.id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08';
select item, done, planned, contract_id from public.deliverables
 where company_id = 'dc5976ca-b3eb-46ba-b7c9-a7a4dc262e08' order by item;

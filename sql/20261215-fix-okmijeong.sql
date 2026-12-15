-- 옥미정: 실행 항목을 종류마다 한 줄로 정리 (2026-12-15, PR claude/fix-okmijeong)
--   업체 f2aa5dfa-9b7e-4c32-8f26-98af357e019f (12/14 옥미정 통진점을 합친 뒤)
--   원인: 11/12 가져오기 때 계약 없는 실행 항목이 종류마다 두 줄씩 들어감(기자단 0/15 ×2, 인스타 0/1 ×2, 영수증 0/20 + 7/20)
--         → 사이드 탭이 더해서 기자단 0/30 · 영수증 7/40 · 인스타 0/2로 보임
--   맞는 수량(사용자 확인 2026-12-15): 영수증 0/20 · 기자단 0/15 · SEO 1/1(완료) · 인스타 0/1
-- 실행: 소유자가 Supabase SQL Editor에서 ①→②→③→④ 순서로. ③은 한 번에(begin~commit)
-- 영향: deliverables 3행 삭제 + 4행 수정 · 업체 기록 1줄. 계약·회차·캘린더·작업 기록 안 건드림
--   예전 계약(22-11-15)의 영수증 50/50 줄(85a9b53d…)은 그 계약 기록이라 그대로 둠(사이드는 최근 계약만 셈)

-- ① 확인 (읽기만) ─────────────────────────────────────────────
-- 실행 항목 8줄 — 아래 ③의 id와 같은지
select id, item, contract_id, done, planned
  from public.deliverables where company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f' order by item, id;
-- 최근 계약 = d5d02f7a…(26-01-15 재계약, 158.4만)
select id, kind, paid_at, amount_won, renew_due
  from public.contracts where company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f' order by paid_at;

-- ② 백업 ──────────────────────────────────────────────────────
-- 결과(한 칸 JSON)를 복사해 backups/fix-okmijeong-20261215.json 으로 소유자 PC에 보관(공개 저장소라 커밋하지 말 것)
select jsonb_agg(to_jsonb(x)) as backup
  from public.deliverables x where company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f';

-- ③ 실행 ──────────────────────────────────────────────────────
begin;

-- 3-1. 남길 4줄: 맞는 수량으로 · 최근 계약(d5d02f7a…)에 연결
update public.deliverables set done = 0, planned = 20, contract_id = 'd5d02f7a-a9c4-4b25-9c6c-3dc236964c24'
 where id = '46346c49-cfe2-410c-bd54-7c7d50fdd413' and company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f'; -- 영수증
update public.deliverables set done = 0, planned = 15, contract_id = 'd5d02f7a-a9c4-4b25-9c6c-3dc236964c24'
 where id = '4cbdd07b-874e-4ada-9cfe-fbdf368534f7' and company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f'; -- 기자단
update public.deliverables set done = 1, planned = 1,  contract_id = 'd5d02f7a-a9c4-4b25-9c6c-3dc236964c24'
 where id = '36bb08b7-2106-420e-879d-52cad95b5d92' and company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f'; -- SEO (완료)
update public.deliverables set done = 0, planned = 1,  contract_id = 'd5d02f7a-a9c4-4b25-9c6c-3dc236964c24'
 where id = 'b3cbde92-5ca0-479d-8c83-64656e4a774b' and company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f'; -- 인스타

-- 3-2. 겹치는 줄 3개 삭제 (기자단 0/15 · 영수증 7/20 · 인스타 0/1)
delete from public.deliverables
 where id in ('1bca0fcc-373f-415e-92a7-082bedae8b2c', 'bfcfe6e7-ddfa-44df-a9b3-8bb9b098766b', '427fd600-04f1-4bad-8300-e417cbc3e359')
   and company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f';

insert into public.company_events (company_id, kind, body)
values ('f2aa5dfa-9b7e-4c32-8f26-98af357e019f', 'system',
        '데이터 정리: 가져오기 때 겹친 실행 항목 정리 · 종류마다 한 줄(영수증 0/20 · 기자단 0/15 · SEO 1/1 · 인스타 0/1, 26-01-15 계약) (2026-12-15)');

commit;

-- ④ 결과 확인 (읽기만) ─────────────────────────────────────────
-- 5줄: 영수증 0/20 · 기자단 0/15 · SEO 1/1 · 인스타 0/1 (전부 d5d02f7a…) + 예전 계약 영수증 50/50(0df2fc3c…)
select item, done, planned, contract_id from public.deliverables
 where company_id = 'f2aa5dfa-9b7e-4c32-8f26-98af357e019f' order by contract_id, item;

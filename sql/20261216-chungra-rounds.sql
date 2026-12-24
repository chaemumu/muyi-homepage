-- 복호두 청라점: 명단 회차를 계약 기준으로 다시 나눔 (2026-12-16, PR claude/chungra-rounds)
--   업체 35ef59ad-6544-468e-ac35-4e8cdcfb1aa7
--   원인: 2025-05-29~2026-05-29 계약이 계약 DB에 없고, 그 뒤 재계약(결제 7/24, 15회)도 선재계약으로 안 들어가
--         5/29 이후 회차가 예전 계약 번호(11·12·13·14·15·16)로 이어져 '16/15 · 남은 0회차'(재계약 임박)로 보였음
--   맞는 회차(사용자 확인 2026-12-16): 5/29 계약 종료 뒤 모집부터 새 계약 1회차 → 지금 12/3 명단 = 6회차
--     첫 계약(24년)   1-1 ~ 11-1              그대로
--     둘째 계약(25-26) 1회차 ~ 10회차 (마감 25-07-14 ~ 26-05-22) → '1-2' ~ '10-2' (지난 계약 표시, 번호 그대로)
--     지금 계약        11·12·13·14회차 (마감 6/21 ~ 9/20)          → 1·2·3·4회차
--                      10/24 모집 15회차                           → 5회차
--                      12/3 모집 6회차                             (화면에서 이미 6으로 바꿈 — 그대로)
--     11/30 모집 칩(1완) = 12/3과 같은 모집(북마크가 12/3로 저장) → 이번 회차만 삭제(skipped, 되돌릴 수 있음)
-- 실행: 소유자가 Supabase SQL Editor에서 ①→②→③→④ 순서로. ③은 한 번에(begin~commit)
-- 영향: rounds 15행 회차 번호·이름만(명단 사람·체크·글 링크 그대로) · camp_tasks 1행 skipped · 업체 기준점 1칸 · 업체 기록 1줄

-- ① 확인 (읽기만) ─────────────────────────────────────────────
-- 28행: txt 01:001~011(1-1~11-1) · txt 02:001~014(1회차~14회차) · 10/24(15) · 12/3(6) · r:…:24:1(15, 명단 0명)
select round_no, round_label, state, cycle_on, deadline, import_key
  from public.rounds where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' order by coalesce(deadline, cycle_on), import_key;
-- 11/30 모집 label 1 · 완 / 12/3 모집 label 6
select cycle_on, step, label, phase, skipped from public.camp_tasks
 where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and step = '모집' and cycle_on >= '2026-11-01' order by cycle_on;

-- ② 백업 ──────────────────────────────────────────────────────
-- 결과(한 칸 JSON)를 복사해 backups/chungra-rounds-20261216.json 으로 소유자 PC에 보관(공개 저장소라 커밋하지 말 것)
select jsonb_build_object(
  'rounds', (select jsonb_agg(to_jsonb(x)) from public.rounds x where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7'),
  'camp_tasks', (select jsonb_agg(to_jsonb(x)) from public.camp_tasks x where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and cycle_on >= '2026-10-01'),
  'company', (select to_jsonb(x) from public.companies x where id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7')) as backup;

-- ③ 실행 ──────────────────────────────────────────────────────
begin;

-- 3-1. 둘째 계약 1~10회차 → 지난 계약 'N-2' (번호·명단 그대로)
update public.rounds set round_label = '1-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:001';
update public.rounds set round_label = '2-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:002';
update public.rounds set round_label = '3-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:003';
update public.rounds set round_label = '4-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:004';
update public.rounds set round_label = '5-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:005';
update public.rounds set round_label = '6-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:006';
update public.rounds set round_label = '7-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:007';
update public.rounds set round_label = '8-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:008';
update public.rounds set round_label = '9-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:009';
update public.rounds set round_label = '10-2' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:010';

-- 3-2. 지금 계약: 예전 11~14회차 → 1~4회차 (지금 계약 텍스트 회차 = 03)
update public.rounds set round_no = 1, round_label = '1회차', import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:03:001' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:011'; -- 예전 11회차
update public.rounds set round_no = 2, round_label = '2회차', import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:03:002' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:012'; -- 예전 12회차
update public.rounds set round_no = 3, round_label = '3회차', import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:03:003' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:013'; -- 예전 13회차
update public.rounds set round_no = 4, round_label = '4회차', import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:03:004' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and import_key = 'txt:35ef59ad-6544-468e-ac35-4e8cdcfb1aa7:02:014'; -- 예전 14회차

-- 3-3. 10/24 모집 15회차 → 5회차
update public.rounds set round_no = 5, round_label = '5' where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and cycle_on = '2026-10-24';

-- 3-4. 11/30 모집 칩(12/3과 같은 모집) → 이번 회차만 삭제
update public.camp_tasks set skipped = true where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' and cycle_on = '2026-11-30' and step = '모집';

-- 3-5. 업체 회차 기준점(가장 낮은 우선순위) = 10/24 5회차
update public.companies set camp_round_done = 5, camp_round_cycle = '2026-10-24' where id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7';

insert into public.company_events (company_id, kind, body)
values ('35ef59ad-6544-468e-ac35-4e8cdcfb1aa7', 'system',
        '데이터 정리: 명단 회차를 계약 기준으로 나눔 — 25~26년 계약 1~10회차 → 1-2~10-2(지난 계약) · 5/29 이후 11~15회차 → 1~5회차 · 12/3 = 6회차 · 11/30 중복 모집 삭제 (2026-12-16)');

commit;

-- ④ 결과 확인 (읽기만) ─────────────────────────────────────────
-- 1-1~11-1 · 1-2~10-2 · 1회차~4회차(03) · 10/24 = 5 · 12/3 = 6
select round_no, round_label, cycle_on, deadline, import_key
  from public.rounds where company_id = '35ef59ad-6544-468e-ac35-4e8cdcfb1aa7' order by coalesce(deadline, cycle_on), import_key;

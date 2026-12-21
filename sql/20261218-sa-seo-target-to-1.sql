-- 계약 업체 실행 항목: SA · SEO · 타겟팅 계약 수량을 1로 정리 (2026-12-18, 행님 요청)
--   대상: 계약 업체(stage='결제')에서 SA·SEO·타겟팅(예전 이름 '플레이스 SA'·'인스타 타겟' 포함)의
--         계약 수량 합(모든 계약)이 2 이상인 업체 — 업체 팝업 '실행 항목' 합산과 같은 기준
--   원인: 이 세 항목은 계약하면 바로 진행하는데, 완료 체크가 빠진 채 재계약하면 잔여 1 + 새 1 = 2로 이월되거나 계약마다 1씩 쌓임
--   규칙(행님 확인 2026-12-18): 계약 = 1. 완료가 1 이상이면 완료 1(잔여 0), 완료 0이면 잔여 1 (0.5처럼 1 미만은 그대로)
--   방법: 업체·항목마다 최근 계약 줄 1개에 계약 1·완료(위 규칙)를 넣고, 나머지 줄은 계약 0·완료 0 (줄은 지우지 않음)
-- 실행: 소유자가 Supabase SQL Editor에서 ①→②→③→④ 순서로. ③은 한 번에(begin~commit) — 중간에 오류 나면 전부 취소됨
-- 영향: deliverables 계약·완료 수량만 바뀜 + 업체마다 업체 기록 1줄. 작업 기록(work_logs)·계약·회차·캘린더 코드는 안 건드림
--   ※ 캘린더 사이드 탭도 같은 실행 항목을 읽으므로 거기 수량 표시도 같이 바뀜 (docs/calendar-sync-todo.md)

-- ① 확인 (읽기만) ─────────────────────────────────────────────
-- 1-1. 바뀔 업체·항목 목록 (현재 → 바뀐 뒤). 목록이 맞는지 확인하고 ③ 실행
with d as (
  select dl.company_id,
         case when trim(dl.item) ~* '^(플레이스\s*)?SA$' then 'SA'
              when trim(dl.item) ~* '^SEO$' then 'SEO'
              when trim(dl.item) ~ '^(인스타\s*)?타겟(팅)?$' then '타겟팅' end as label,
         dl.item, dl.planned, dl.done
    from public.deliverables dl join public.companies c on c.id = dl.company_id
   where c.stage = '결제'
)
select c.name as 업체명, c.run_status as 상태, d.label as 항목,
       sum(coalesce(d.planned, 0)) as 현재_계약, sum(coalesce(d.done, 0)) as 현재_완료,
       1 as 바뀐_계약, least(sum(coalesce(d.done, 0)), 1) as 바뀐_완료,
       1 - least(sum(coalesce(d.done, 0)), 1) as 바뀐_잔여,
       string_agg(d.item || ' ' || coalesce(d.planned::text, '—') || '/' || coalesce(d.done::text, '0'), ', ') as 원래_줄들
  from d join public.companies c on c.id = d.company_id
 where d.label is not null
 group by c.name, c.run_status, d.label
having sum(coalesce(d.planned, 0)) >= 2
 order by c.name, d.label;

-- 1-2. 화육면 원인 확인: 타겟팅 줄이 어느 계약에서 왔는지 + 그 종류 작업 기록
select c.name, dl.item, dl.planned, dl.done, ct.kind, ct.paid_at, dl.created_at, dl.updated_at
  from public.deliverables dl
  join public.companies c on c.id = dl.company_id
  left join public.contracts ct on ct.id = dl.contract_id
 where c.name like '%화육면%' and trim(dl.item) ~ '^(인스타\s*)?타겟(팅)?$'
 order by ct.paid_at;
select w.item, w.title, w.status, w.qty, w.scheduled_on, w.done_on, w.created_at
  from public.work_logs w join public.companies c on c.id = w.company_id
 where c.name like '%화육면%' and coalesce(w.item, w.title) ~ '인스타|타겟'
 order by w.created_at;

-- ② 백업 ──────────────────────────────────────────────────────
-- 결과(한 칸 JSON)를 복사해 backups/sa-seo-target-20261218.json 으로 소유자 PC에 보관(공개 저장소라 커밋하지 말 것)
select jsonb_agg(to_jsonb(dl)) as backup
  from public.deliverables dl join public.companies c on c.id = dl.company_id
 where c.stage = '결제'
   and (trim(dl.item) ~* '^(플레이스\s*)?SA$' or trim(dl.item) ~* '^SEO$' or trim(dl.item) ~ '^(인스타\s*)?타겟(팅)?$');

-- ③ 실행 ──────────────────────────────────────────────────────
begin;

create temp table fix_rows on commit drop as
with d as (
  select dl.id, dl.company_id, dl.planned, dl.done, ct.paid_at,
         case when trim(dl.item) ~* '^(플레이스\s*)?SA$' then 'SA'
              when trim(dl.item) ~* '^SEO$' then 'SEO'
              when trim(dl.item) ~ '^(인스타\s*)?타겟(팅)?$' then '타겟팅' end as label
    from public.deliverables dl
    join public.companies c on c.id = dl.company_id
    left join public.contracts ct on ct.id = dl.contract_id
   where c.stage = '결제'
), g as (
  select company_id, label, sum(coalesce(planned, 0)) as p, sum(coalesce(done, 0)) as dn
    from d where label is not null
   group by company_id, label
  having sum(coalesce(planned, 0)) >= 2
)
select d.id, d.company_id, d.label, g.p, g.dn,
       row_number() over (partition by d.company_id, d.label
                          order by d.paid_at desc nulls last, d.planned desc nulls last, d.id) as rn
  from d join g on g.company_id = d.company_id and g.label = d.label;

-- 3-1. 업체·항목마다 최근 계약 줄 = 계약 1 · 완료(1 이상이면 1, 아니면 그대로)
update public.deliverables x set planned = 1, done = least(f.dn, 1)
  from fix_rows f where x.id = f.id and f.rn = 1;
-- 3-2. 나머지 줄 = 계약 0 · 완료 0 (합산이 1이 되게, 줄은 남김)
update public.deliverables x set planned = 0, done = 0
  from fix_rows f where x.id = f.id and f.rn > 1;

-- 3-3. 업체 기록 (업체마다 1줄)
insert into public.company_events (company_id, kind, body)
select company_id, 'system',
       '데이터 정리: 실행 항목 ' || string_agg(label || ' ' || p || '→1' || case when dn >= 1 then '(완료)' else '' end, ', ' order by label)
       || ' — SA·SEO·타겟팅은 계약 1회 (2026-12-18)'
  from (select distinct company_id, label, p, dn from fix_rows) s
 group by company_id;

commit;

-- ④ 결과 확인 (읽기만) ─────────────────────────────────────────
-- ①의 1-1을 다시 실행 → 0줄이면 끝. 업체 팝업 '계약·실행 > 실행 항목'에서 SA·SEO·타겟팅 계약 수량 1 확인

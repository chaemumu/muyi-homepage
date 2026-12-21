-- 영업 담당 '김동환B' 되돌리기 (2026-12-21, 행님 요청)
--   배경: 회사에 김동환이 2명이었음. 엑셀 '_체험단.xlsx' 총관리 시트 담당자 칸에 '김동환B'인 업체는 3곳뿐
--         (148행 빛고을떡갈비 2024-11-29 · 171행 나미의 다락방 2024-10-14 · 199행 샘골로 본점 2024-07-19).
--         CRM으로 옮기면서 '김동환'(행님 계정)으로 합쳐짐
--   규칙(행님 확인): 김동환B는 계정 없음(퇴사 등) → 영업 담당 계정 연결은 비우고(sales_owner = null) 이름만 '김동환B'
--         그 업체의 해당 계약(결제일 위와 같음) 담당 이름도 '김동환B'
--   ※ 담당자별 시트 파일에 '김동환B' 시트가 따로 있었다면 대상이 더 있을 수 있음 — 이 SQL은 엑셀 총관리 3곳만
-- 실행: 소유자가 Supabase SQL Editor에서 ①→②→③→④ 순서로. ③은 한 번에(begin~commit)
-- 영향: companies 영업 담당 2칸 + contracts 담당 이름 + 업체 기록 1줄씩. 관리 담당·결제·회차·캘린더는 안 건드림
--   ※ DB 트리거 guard_sales_owner(마스터가 아니면 영업 담당 유지)가 SQL Editor에서도 막는지 확실치 않음 → ④에서 꼭 확인

-- ① 확인 (읽기만) ─────────────────────────────────────────────
-- 1-1. 대상 업체 — 3줄이어야 함. 이름이 비슷한 업체가 더 나오면 ③의 목록에서 id로 골라야 함(행님께 먼저 확인)
select c.id, c.name, c.stage, c.run_status, c.sales_owner, c.sales_owner_name, c.manager_owner_name, c.address
  from public.companies c
 where replace(c.name, ' ', '') in ('빛고을떡갈비', '나미의다락방', '샘골로본점')
 order by c.name;
-- 1-2. 그 업체의 계약 — 결제일이 위 날짜인 줄이 바뀜
select c.name, ct.id, ct.kind, ct.paid_at, ct.amount_won, ct.owner_name
  from public.contracts ct join public.companies c on c.id = ct.company_id
 where replace(c.name, ' ', '') in ('빛고을떡갈비', '나미의다락방', '샘골로본점')
 order by c.name, ct.paid_at;

-- ② 백업 (결과 JSON을 복사해 보관 — 저장소에 올리지 말 것) ─────────
select json_build_object(
  'companies', (select json_agg(c) from public.companies c where replace(c.name, ' ', '') in ('빛고을떡갈비', '나미의다락방', '샘골로본점')),
  'contracts', (select json_agg(ct) from public.contracts ct join public.companies c on c.id = ct.company_id
                 where replace(c.name, ' ', '') in ('빛고을떡갈비', '나미의다락방', '샘골로본점'))
) as backup_20261221_kimdonghwan_b;

-- ③ 실행 ──────────────────────────────────────────────────────
begin;
create temp table kb_target on commit drop as
select c.id as company_id, c.sales_owner_name as before_name, t.paid_at
  from public.companies c
  join (values ('빛고을떡갈비', date '2024-11-29'), ('나미의다락방', date '2024-10-14'), ('샘골로본점', date '2024-07-19')) t(key, paid_at)
    on replace(c.name, ' ', '') = t.key;

-- 업체가 정확히 3곳이 아니면 여기서 멈춤(전부 취소)
do $$ begin
  if (select count(distinct company_id) from kb_target) <> 3 then
    raise exception '대상 업체가 3곳이 아님 (%곳) — ① 결과를 행님께 확인', (select count(distinct company_id) from kb_target);
  end if;
end $$;

update public.companies c
   set sales_owner = null, sales_owner_name = '김동환B'
  from kb_target t
 where c.id = t.company_id;

update public.contracts ct
   set owner_name = '김동환B'
  from kb_target t
 where ct.company_id = t.company_id and ct.paid_at::date between t.paid_at - 1 and t.paid_at + 1;  -- 시간대(UTC·KST) 차이로 하루 밀린 경우까지

insert into public.company_events (company_id, kind, body)
select company_id, 'system', '정보 수정' || chr(10) || '영업 담당: ' || coalesce(before_name, '(비어 있음)') || ' → 김동환B (엑셀 총관리 원본 기준, 계정 없음)'
  from kb_target;
commit;

-- ④ 결과 확인 — 3곳 모두 sales_owner 비어 있음 · 이름 김동환B, 계약 담당 김동환B여야 함
--    sales_owner가 그대로면 트리거 guard_sales_owner가 막은 것 → 행님께 알릴 것
select c.name, c.sales_owner, c.sales_owner_name, ct.paid_at, ct.owner_name
  from public.companies c left join public.contracts ct on ct.company_id = c.id
 where replace(c.name, ' ', '') in ('빛고을떡갈비', '나미의다락방', '샘골로본점')
 order by c.name, ct.paid_at;

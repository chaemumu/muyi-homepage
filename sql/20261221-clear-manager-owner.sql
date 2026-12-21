-- '관리 담당' 데이터 비우기 (2026-12-21, 행님 요청 · 대표님 협의 완료)
--   화면에서 '관리 담당'을 뺐고(PR #208), 데이터도 지움: 모든 업체의 manager_owner(계정)·manager_owner_name(이름)을 null로
--   칸(열) 자체는 남김 — 캘린더·아침 요약(daily-digest)·알림 함수가 아직 이 칸을 읽어서, 지우면 그 화면이 바로 멈춤.
--   칸 삭제는 맨 아래 ⑤(캘린더 정리 후에만)
-- 실행: 소유자가 Supabase SQL Editor에서 ①→②→③→④. ③은 한 번에(begin~commit)
-- 영향: companies 두 칸 + 업체 기록 1줄씩. 캘린더는 '관리 담당 없으면 영업 담당'을 보여 주므로 담당 표시가 영업 담당으로 바뀜

-- ① 확인 (읽기만) — 비울 업체 수와 사람별 건수
select manager_owner_name, count(*) as 업체수, count(*) filter (where stage = '결제') as 계약업체
  from public.companies
 where manager_owner is not null or manager_owner_name is not null
 group by 1 order by 2 desc;

-- 1-2. 관리 담당 칸을 쓰는 DB 트리거가 있는지 (있으면 ③에서 알림이 갈 수 있음 → 결과를 행님께)
select event_object_table, trigger_name, action_statement
  from information_schema.triggers
 where event_object_table = 'companies';

-- ② 백업 (결과 JSON을 복사해 보관 — 저장소에 올리지 말 것)
select json_agg(json_build_object('id', id, 'name', name, 'manager_owner', manager_owner, 'manager_owner_name', manager_owner_name)) as backup_20261221_manager_owner
  from public.companies
 where manager_owner is not null or manager_owner_name is not null;

-- ③ 실행
begin;
insert into public.company_events (company_id, kind, body)
select id, 'system', '정보 수정' || chr(10) || '관리 담당: ' || coalesce(manager_owner_name, '(이름 없음)') || ' → (비어 있음) (관리 담당 항목 삭제)'
  from public.companies
 where manager_owner is not null or manager_owner_name is not null;
update public.companies
   set manager_owner = null, manager_owner_name = null
 where manager_owner is not null or manager_owner_name is not null;
commit;

-- ④ 결과 확인 — 0이어야 함
select count(*) as 남은_관리담당 from public.companies where manager_owner is not null or manager_owner_name is not null;

-- ⑤ 칸(열) 삭제 — ★ 지금 실행 금지. 캘린더 담당자가 docs/calendar-sync-todo.md 6번을 끝내고,
--    daily-digest·crm-notify·notify-assign 함수에서도 이 칸을 뺀 뒤에만
-- alter table public.companies drop column manager_owner, drop column manager_owner_name;

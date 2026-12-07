-- 무이 콘텐츠: 데드라인 칸(due_on) 추가 + 진행 상태 '업로드 완료' → '업로드' (2026-12-07, PR claude/content-deadline)
-- 실행: 소유자가 Supabase SQL Editor에서 ①→②→③ 순서로. 화면 코드는 SQL 실행 전에 머지돼도 깨지지 않음
--   (실행 전: 데드라인 칸만 저장 실패 · 예전 '업로드 완료' 값은 화면에서 '업로드'로 읽음)
-- 영향: content_items 한 테이블만. 다른 테이블(camp_tasks·cal_marks·rounds 등) 안 건드림. 행 삭제 없음.

-- ① 확인 (읽기만) ─────────────────────────────────────────────
-- 상태별 건수 · 바뀔 행 수
select status, count(*) from public.content_items group by status order by status;
-- 상태 체크 제약이 있는지 (있으면 ③에서 '업로드 완료'를 '업로드'로 바꿔 다시 만듦)
select conname, pg_get_constraintdef(oid) from pg_constraint
 where conrelid = 'public.content_items'::regclass and contype = 'c';
-- due_on 칸이 이미 있는지 (0줄이어야 정상)
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'content_items' and column_name = 'due_on';

-- ② 백업 (상태가 바뀔 행만) ────────────────────────────────────
-- 아래 결과를 SQL Editor에서 JSON으로 내보내 backups/content-items-status-20261207.json 으로 보관
select id, title, status from public.content_items where status = '업로드 완료' order by id;

-- ③ 실행 ──────────────────────────────────────────────────────
begin;

alter table public.content_items add column if not exists due_on date;
comment on column public.content_items.due_on is '데드라인(업로드 마감일) — 작업 기간(starts_on~ends_on)과 별개';
create index if not exists content_items_due_on_idx on public.content_items (due_on);

do $$
declare r record; defs text[] := '{}'; names text[] := '{}'; i int;
begin
  -- '업로드 완료'가 들어 있는 체크 제약을 잠시 떼고
  for r in select conname, pg_get_constraintdef(oid) def from pg_constraint
            where conrelid = 'public.content_items'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%업로드 완료%' loop
    names := names || r.conname; defs := defs || replace(r.def, '업로드 완료', '업로드');
    execute format('alter table public.content_items drop constraint %I', r.conname);
  end loop;
  -- 값 바꾸고
  update public.content_items set status = '업로드' where status = '업로드 완료';
  -- 같은 이름으로 '업로드'를 허용하는 제약 다시 붙임
  for i in 1 .. coalesce(array_length(names, 1), 0) loop
    execute format('alter table public.content_items add constraint %I %s', names[i], defs[i]);
  end loop;
end $$;

commit;

-- 확인: '업로드 완료' 0건 · due_on 칸 있음
select status, count(*) from public.content_items group by status order by status;

-- ④ 되돌리기 (필요할 때만) ────────────────────────────────────
-- update public.content_items set status = '업로드 완료' where id in (/* ② 백업의 id 목록 */);
-- alter table public.content_items drop column due_on;   -- 데드라인 값도 같이 사라짐

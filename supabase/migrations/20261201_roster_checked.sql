-- ⑤ 명단 체크리스트 '글 보기' 옆 확인 체크 (2026-12-01): 단순 확인용 — 완료(done)·재촉 대상과 무관
-- 북마크 합치기(rn-import merge.js)는 같은 회차에서 이 칸을 건드리지 않음, 다른 회차로 옮길 땐 가져감
alter table public.roster add column if not exists checked boolean not null default false;
comment on column public.roster.checked is '⑤ 명단 체크리스트 수동 확인 체크 (단순 확인용)';

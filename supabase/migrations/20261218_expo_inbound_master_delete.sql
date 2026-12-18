-- 2026-12-18
-- 1) 문의함 = 인바운드 DB, 가망 업체 = 아웃바운드 DB.
--    박람회 이벤트(/expo-event 인스타그램 홍보·계정 진단) 신청은 인바운드 → 문의함(contacts)에만 쌓는다.
--    2026-12-17에 만든 '신청 → 가망 업체 자동 등록' 트리거를 없앤다.
--    이미 만들어진 가망(lead_source='expo-event')은 지우지 않는다 — 삭제는 마스터가 직접 판단.
drop trigger if exists contacts_expo_event_lead on public.contacts;
drop function if exists public.lead_from_expo_event();

-- 2) DB 삭제는 마스터 전용.
--    업체 DB(companies)·업체 기록(company_events)·계약(contracts)은 지금 관리자 누구나 DELETE 가능 → 마스터만.
--    RESTRICTIVE 정책: 기존 'admins all'(관리자) 조건과 함께 마스터 조건도 만족해야 삭제됨. 조회·등록·수정은 그대로.
--    문의함(contacts)·상담 기록(contact_events)은 원래 DELETE 정책이 없어 앱에서 아무도 삭제할 수 없음(그대로).
drop policy if exists "master only delete" on public.companies;
create policy "master only delete" on public.companies as restrictive for delete to authenticated using ((select is_master()));
drop policy if exists "master only delete" on public.company_events;
create policy "master only delete" on public.company_events as restrictive for delete to authenticated using ((select is_master()));
drop policy if exists "master only delete" on public.contracts;
create policy "master only delete" on public.contracts as restrictive for delete to authenticated using ((select is_master()));

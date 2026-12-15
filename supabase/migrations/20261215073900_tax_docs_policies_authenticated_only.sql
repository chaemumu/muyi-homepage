-- 2026-12-15 운영 적용 완료 (Supabase MCP apply_migration)
-- tax-docs 정책이 public(anon 포함)에 걸려 있어, 홈페이지 방문자(anon)가 attachments에 올릴 때마다
-- is_master() 실행 권한 오류(permission denied for function is_master) → 첨부 업로드 전부 실패(2026-12-02~).
-- biz-docs와 같이 authenticated로 한정. 마스터는 로그인 사용자라 세금계산서 기능 동작 동일.
-- 교훈: storage.objects 정책은 roles를 반드시 지정(public 금지) — anon 업로드에 함께 평가됨.
alter policy "master upload tax-docs" on storage.objects to authenticated;
alter policy "master read tax-docs" on storage.objects to authenticated;
alter policy "master delete tax-docs" on storage.objects to authenticated;

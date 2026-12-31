-- 견적서를 업체 없이도 저장할 수 있게 함 (추가 변경만 · 기존 데이터·삭제 없음)
alter table public.documents alter column company_id drop not null;

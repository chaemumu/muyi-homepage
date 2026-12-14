-- 정산 원장: 용역·하청 지급 구분 (2026-12-14)
-- payout_type: null = 기존 결제/환불 줄, 'freelance' = 개인 프리랜서 용역(사업소득 3.3% 원천징수), 'subcontract' = 회사 하청(부가세 10% 별도, 세금계산서)
-- 금액(원): supply_won = 세전 금액/공급가액, withhold_won = 원천세(소득세 3% + 지방세 0.3%, 각 10원 절사), vat_won = 부가세, net_won = 실지급액
-- 추가만 하는 변경(기존 행·컬럼 그대로, 기존 행은 payout_type null). 지급 줄은 kind='지급', amount_won=null 로 저장해 매출·인센 집계에 안 섞임.
alter table public.ledger
  add column if not exists payout_type text check (payout_type in ('freelance','subcontract')),
  add column if not exists supply_won numeric,
  add column if not exists withhold_won numeric,
  add column if not exists vat_won numeric,
  add column if not exists net_won numeric;
create index if not exists ledger_payout_type_idx on public.ledger (payout_type) where payout_type is not null;

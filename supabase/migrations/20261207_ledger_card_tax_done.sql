-- 정산 원장: 결제방식이 카드(개인·법인)면 세금계산서 = '완료' 자동. 새 행·결제방식을 바꾼 수정에만 적용(카드인 행의 세금계산서를 따로 누르는 건 허용).
create or replace function public.ledger_card_tax() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.pay_method ~ '카드' and (tg_op = 'INSERT' or new.pay_method is distinct from old.pay_method) then new.tax_invoice := '완료'; end if;
  return new;
end $$;
drop trigger if exists ledger_card_tax on public.ledger;
create trigger ledger_card_tax before insert or update of pay_method on public.ledger for each row execute function public.ledger_card_tax();
-- 기존 데이터 보정(카드인데 미처리 1건)은 사용자 확인 후 따로 실행:
-- update public.ledger set tax_invoice = '완료' where pay_method ~ '카드' and coalesce(tax_invoice,'') <> '완료';

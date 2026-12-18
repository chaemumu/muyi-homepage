-- 문의함 담당자(contacts.assignee) 배정·변경은 마스터만 (2026-12-17)
-- 일반 관리자(admin): 상태·메모·다음 연락일 등은 그대로 수정 가능, assignee 만 변경 불가.
-- 서비스 역할(문의 접수 함수·pg_cron, auth.uid() 가 null)과 마스터는 제한 없음.
-- 관리자가 직접 등록(전화·카톡 문의)할 때는 담당자가 본인으로 고정된다.
create or replace function public.guard_contacts_assignee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_master() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.assignee := auth.uid();
  elsif new.assignee is distinct from old.assignee then
    new.assignee := old.assignee;
  end if;
  return new;
end;
$$;

drop trigger if exists a_guard_contacts_assignee on public.contacts;
create trigger a_guard_contacts_assignee
  before insert or update on public.contacts
  for each row execute function public.guard_contacts_assignee();

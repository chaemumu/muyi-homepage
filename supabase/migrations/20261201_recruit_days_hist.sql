-- 매월 모집일 변경 이력 (2026-12-01~): 모집일을 바꿔도 지난 회차(모집·발표·마감)는 예전 모집일 그대로 달력에 남게
-- recruit_days_hist = [{ "to": "YYYY-MM-DD", "days": [5, 20] }, …] — 'to' 이전 회차는 그 days로 만든다
alter table public.companies add column if not exists recruit_days_hist jsonb not null default '[]'::jsonb;

-- recruit_days가 바뀌면 자동 기록 (경계 = 오늘 KST). 화면이 같은 update에 이력을 직접 넣었으면(모집 칩 끌기) 그대로 둠
create or replace function public.track_recruit_days() returns trigger language plpgsql set search_path = public as $$
begin
  if new.recruit_days is distinct from old.recruit_days
     and new.recruit_days_hist is not distinct from old.recruit_days_hist
     and coalesce(array_length(old.recruit_days, 1), 0) > 0 then
    new.recruit_days_hist := coalesce(old.recruit_days_hist, '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object('to', (now() at time zone 'Asia/Seoul')::date, 'days', to_jsonb(old.recruit_days)));
  end if;
  return new;
end $$;

drop trigger if exists companies_recruit_days_hist on public.companies;
create trigger companies_recruit_days_hist before update of recruit_days on public.companies
  for each row execute function public.track_recruit_days();

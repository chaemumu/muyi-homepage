-- 블로거 이력 (2026-11-30): 전체 업체 명단(roster)에서 같은 블로그 아이디의 선정·작성·미작성·취소 횟수
-- 상태(저장하지 않고 계산): 취소 = cancelled · 작성 = 글 링크 또는 완료 체크 · 미작성 = 마감 지남(마감일 없는 예전 텍스트 회차는 끝난 회차) + 링크 없음 + 취소 아님 · 나머지 = 진행 중
-- 체험단 상세 명단·체크리스트 닉네임 옆 '이력' 배지가 씀 (assets/crm-camp.js histB)
create index if not exists roster_blog_id_idx on public.roster ((lower(substring(blog_url from 'blog\.naver\.com/([A-Za-z0-9_-]+)'))));

create or replace function public.blogger_history(p_ids text[], p_except uuid default null)
returns table(blog_id text, picked int, posted int, missed int, cancelled int, open int, recent jsonb)
language sql stable security definer set search_path = public as $$
  with x as (
    select lower(substring(ro.blog_url from 'blog\.naver\.com/([A-Za-z0-9_-]+)')) bid, r.round_no, r.round_label, r.deadline, r.cycle_on, r.recruit_on, c.name co,
      case when ro.cancelled then '취소'
           when ro.post_url is not null or ro.done then '작성'
           when (r.deadline is not null and r.deadline < (now() at time zone 'Asia/Seoul')::date) or (r.deadline is null and r.state = '완료') then '미작성'
           else '진행' end st
    from roster ro join rounds r on r.id = ro.round_id join companies c on c.id = r.company_id
    where public.is_admin()
      and lower(substring(ro.blog_url from 'blog\.naver\.com/([A-Za-z0-9_-]+)')) = any (select lower(unnest(p_ids)))
      and (p_except is null or ro.round_id <> p_except)
  )
  select bid, count(*)::int, count(*) filter (where st = '작성')::int, count(*) filter (where st = '미작성')::int, count(*) filter (where st = '취소')::int, count(*) filter (where st = '진행')::int,
    coalesce(jsonb_agg(jsonb_build_object('co', co, 'round', coalesce(round_label, round_no::text), 'on', coalesce(deadline, recruit_on, cycle_on), 'st', st)
      order by coalesce(deadline, recruit_on, cycle_on) desc nulls last) filter (where st in ('미작성', '취소')), '[]'::jsonb)
  from x group by bid
$$;
revoke all on function public.blogger_history(text[], uuid) from public, anon;
grant execute on function public.blogger_history(text[], uuid) to authenticated;

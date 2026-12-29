-- 담당자 명함 (2026-12-29): 견적서 하단 명함에 쓰는 팀/직급·전화·이메일 (추가만, 삭제 없음)
-- 실행: https://supabase.com/dashboard/project/pacyhanuwuizcxwoggen/sql/new
alter table public.admins add column if not exists card_title text;
alter table public.admins add column if not exists card_phone text;
alter table public.admins add column if not exists card_email text;

-- 본인 또는 마스터만 명함 3칸 수정 (권한·이름 등 다른 칸은 못 바꿈)
create or replace function public.set_admin_card(p_user uuid, p_title text, p_phone text, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (p_user = (select auth.uid()) or (select public.is_master())) then raise exception '권한이 없습니다'; end if;
  if coalesce(trim(p_phone), '') = '' and coalesce(trim(p_email), '') = '' then raise exception '전화번호 또는 이메일 중 하나는 필요합니다'; end if;
  update public.admins set card_title = nullif(trim(p_title), ''), card_phone = nullif(trim(p_phone), ''), card_email = nullif(trim(p_email), '') where user_id = p_user;
end $$;
revoke all on function public.set_admin_card(uuid, text, text, text) from public, anon;
grant execute on function public.set_admin_card(uuid, text, text, text) to authenticated;

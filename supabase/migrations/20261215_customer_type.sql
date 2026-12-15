-- 고객 유형(누구): B2C 소상공인 매장 / B2B 기업 / B2G 공공기관. 서비스 구분(service_type)과 별개 칸.
alter table public.companies add column if not exists customer_type text;
alter table public.companies drop constraint if exists companies_customer_type_chk;
alter table public.companies add constraint companies_customer_type_chk check (customer_type is null or customer_type in ('B2C','B2B','B2G'));
create index if not exists companies_customer_type_idx on public.companies (customer_type) where stage = '결제';

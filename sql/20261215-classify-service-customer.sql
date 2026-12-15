-- 기존 계약 업체 분류 (서비스 구분 + 고객 유형). 먼저 20261215_customer_type.sql(컬럼 추가) 실행.
-- 백업: 프로젝트 공유폴더 backups/classify-service-customer-20261215.json (id·구분 원본)
begin;
-- 1) 서비스 구분: ETC → 광고 운영(카공족올데이는 프로젝트), 구분 비어 있던 복호두_호매실점 → 체험단
update companies set service_type='프로젝트' where stage='결제' and service_type='ETC' and name like '카공족올데이%';
update companies set service_type='광고 운영' where stage='결제' and service_type='ETC';
update companies set service_type='체험단 패키지' where stage='결제' and service_type is null and name='복호두_호매실점';
-- 2) 고객 유형: 기본 B2C(매장), 기업·기관만 따로
update companies set customer_type='B2C' where stage='결제' and customer_type is null;
update companies set customer_type='B2G' where stage='결제' and name like '중소벤쳐기업부%';
update companies set customer_type='B2B' where stage='결제' and (name like 'RX 코리아%' or name like '미래전람%' or name like '브리드마케팅%' or name like '라마다프라자%' or name like '주식회사 선일에프에스%');
commit;

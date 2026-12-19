# 대표님 실행 대기 SQL 목록

> 업체(가망·계약) 정리 중 만든 SQL 중 **아직 Supabase SQL Editor에서 실행하지 않은 것**.
> 행님이 요청하면 이 목록을 넘긴다. 실행이 끝난 것은 날짜와 함께 '완료'로 옮긴다.
> 캘린더 쪽 미반영 목록은 `docs/calendar-sync-todo.md`.

## 대기
1. **`sql/20261218-sa-seo-target-to-1.sql`**: 계약 업체 SA·SEO·타겟팅 계약 수량 1로 정리 (PR #208)
   - 순서: ① 확인(바뀔 목록 → 행님 확인) → ② 백업 → ③ 실행 → ④ 결과 확인
   - 주의: '지난 계약 실행 내역' 화면을 만들기로 하면, 실행 전에 이 SQL을 고쳐야 함(지금은 예전 계약 줄을 0/0으로 만들어 지난 기록이 사라짐)

## 결정 대기 (SQL 아직 안 만듦)
- 아침 카카오워크 '오늘 할 일' 알림(`daily-digest`) 끄기: `select cron.unschedule(jobname) from cron.job where jobname like 'daily-digest%';` (행님 결정 전)

## 완료
(없음)

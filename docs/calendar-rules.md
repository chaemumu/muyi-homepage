# 캘린더별 규칙 (읽기/쓰기 테이블 · 표시 규칙)

> 목적: 한 곳을 고칠 때 다른 캘린더·칩이 바뀌지 않게, 각 화면이 **무엇을 읽고 무엇을 쓰는지** 한 장에 둔다.
> 코드를 바꾸기 전에 해당 표에서 "쓰기" 칸을 먼저 확인할 것. 상세 명세는 `docs/camp-spec.md`.
> (2026-12-04 코드 조사 기준 — 줄 번호 대신 함수명으로 적음)

## 한눈에 보기

| 화면 | 코드 | 읽기 | 쓰기 |
|---|---|---|---|
| 모집 캘린더(체험단 탭) | `crm-calendar.js` `campEvents`·`campView`·`fillRounds` | `camp_tasks`, `rounds`, `roster`(개수), `companies`, `cal_marks` | 끌기 `moveRecruit`/`moveStep`: `camp_tasks` upsert·update·delete, `companies.recruit_days(_hist)`, `rounds` 날짜 |
| 모집 팝업 | `crm-cal-recruit.js` `recruitPopup` | `camp_tasks`, `rounds`, `camp_holds` | `camp_tasks`(모집 행) upsert/delete, `companies`(회차·팀·선재계약), `rounds` update, `camp_holds` |
| 재계약·홀딩 보드 | `crm-cal-recruit.js` `holdBoard` / 코어 `renewSoon` | `companies`, `camp_holds` | `companies.camp_renew_*`, `camp_holds` |
| 계약 탭 | `crm-cal-contract.js` `contractView` | `companies` | `companies` update |
| 콘텐츠 탭 | `crm-cal-content.js` | (코어 헬퍼) | `cal_marks` |
| 오늘 할 일(마감·2차마감 칸) | `admin.html` `renderToday` → `CRM_CALENDAR.todayCamp` | 모집 캘린더와 **같은 `campEvents`** | 완료 체크만 `camp_tasks` update |
| 발표 상세 팝업(① 명단~⑥ 재촉) | `crm-camp.js` `open()` | `rounds`, `roster`, `camp_tasks` | `rounds` insert/update/**delete**, `roster` insert/update/**delete**, `camp_tasks` insert/update, `companies` |
| 아침 요약 | `supabase/functions/daily-digest` | `camp_tasks`, `rounds`, `roster`, `companies` | 없음(알림만). **일정 규칙이 달력과 따로 복사돼 있음** |

## 캘린더별 표시 규칙

### 1. 모집 캘린더 (모집 칩)
- 칩 = `camp_tasks`(step='모집') 한 행 + `companies.recruit_days` 로 계산한 반복 일정.
- 회차·모/완·계약 회차: **달마다 +1/−1 계산 금지.** 저장값(숫자 label·phase)이 있으면 그대로, 없으면 `due_on`이 가장 늦은 저장 칩의 값을 모든 달에 똑같이 표시(`fillRounds`, `CRM_ROUNDS.roundNo`).
- 회차 번호는 북마크 실행(+1) 또는 사람이 모/완을 바꿀 때만 변함. 미래 회차에 label을 굳히지 않음.
- 재계약 임박: 계약 회차 − 진행 회차 ≤ 1 → 회차 빨간색 + '재계약 임박' 칸, [확인 완료]로 끔. 영구 지점(계약 회차 0)·선재계약 있음은 제외.
- 끌기: 같은 달이면 `recruit_days`까지 변경, **지난 날짜는 옮기지 않음**(`recruit_days_hist`).

### 2. 오늘 할 일 — 마감 / 2차마감
- 전날 마감분 표시, 월요일은 금·토·일분, 연휴 다음날은 연휴분.
- 데이터는 모집 캘린더와 같은 일정 계산(`campEvents`)에서 나옴 → **모집 캘린더 계산을 바꾸면 이 칸도 바뀐다.**

### 3. 발표(발표 칩)
- `camp_tasks` step='발표'. 북마크 첫 저장 시 오늘 날짜로 생성, 수기 발표가 있으면 북마크가 덮어씀(발표일 ±3일의 다른 회차 발표는 `skipped`).

### 4. 마감 / 2차마감 칩
- `camp_tasks` step='마감'·'2차마감'. 날짜는 모집일 + `crm_settings.camp_offsets`.
- 칩이 없어지는 경로: `skipped=true`, `camp_tasks` delete, 또는 계산 대상(모집 회차)이 사라질 때. 아래 연동 맵의 "위험 지점" 참고.

## 이미 정해진 규칙(프로젝트 메모리 반영)
- 추가·보충 명단은 회차를 늘리지 않음(rounds.state='추가').
- 취소 블로거는 '취소'로 저장(`roster.cancelled`).
- 북마크 중복: 새 명단이 기존 회차와 50% 이상 겹치면 새 회차 없이 링크만 합침.
- 텍스트 붙여넣기로 명단 전체 재입력 = 기존 명단 리셋 후 교체.
- 계약 회차 0 = 영구 지점(용강림·가야국수).

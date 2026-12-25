# 연동 맵 + 분리 계획

> 2026-12-04, 북마크 중복 수정·DB 정리 중 다른 업체 마감 칩이 사라진 사고 이후 작성.
> 코드·DB는 바꾸지 않은 조사 결과이며, 아래 3절은 **제안**(승인 후 별도 PR).

## 1. 입력 경로별 영향 범위

| 입력 경로 | 코드 | 건드리는 테이블 |
|---|---|---|
| 리뷰노트 북마크 | `supabase/functions/rn-import/index.ts` (+`merge.js`, `rounds.js`) | `rounds` insert/update/delete, `roster` insert/update/delete, **`camp_tasks`(모집 label·phase, 발표 upsert, 마감 put, 수기 발표 `skipped`)**, `company_events` |
| 텍스트 붙여넣기 | `crm-camp.js` `parseRosterText`·`saveTxtRounds` | `rounds`(import_key `txt:`), `roster`; 전체 재입력 = 해당 업체 txt 회차 delete 후 insert |
| 발표 팝업 수동 입력 | `crm-camp.js` `open()` | `rounds`, `roster`, `camp_tasks`, `companies` |
| 모집 팝업·끌기 | `crm-cal-recruit.js`, `crm-calendar.js` | `camp_tasks`, `companies.recruit_days(_hist)`, `rounds` 날짜 |
| 업체 등록·가져오기 | `crm-companies.js`, `crm-import.js` | `companies`, 초기 `rounds`/`roster` |
| 아침 요약 | `daily-digest` | 읽기 전용(규칙 복사본) |

## 2. 얽힌 지점 (사고 위험)

1. **`camp_tasks`를 쓰는 곳이 4곳**(`crm-calendar.js` 8 upsert, `crm-cal-recruit.js`, `crm-camp.js`, `rn-import`). 마감·발표 칩은 어디서든 생성·skip·삭제된다 → 한 곳 수정이 다른 곳 칩에 번진다.
2. **`rounds` delete가 칩에 번질 수 있음**: 칩 계산(`campEvents`)이 rounds·roster 유무를 보고 마감/발표를 보여줌(예: 명단 없으면 마감도 skip — `rn-import` 수기 발표 정리). 중복 회차 삭제 후 칩이 사라진 이번 사고의 유력 경로. FK cascade 여부는 DB에서 별도 확인 필요.
3. **`rn-import`가 `camp_tasks.skipped`를 직접 씀**(수기 발표 정리 구간) — 업체 범위 필터가 `company_id` 하나뿐이라 SQL 정리와 겹치면 위험.
4. **일정 규칙 복사본 3개**: 달력 `campEvents` / `daily-digest` / `rn-import`의 `cycleForNo`·`recTasks`. 하나만 고치면 어긋남(회차 규칙만 `crm-rounds.js` 한 곳으로 통합됨).
5. **`crm-camp.js`가 1,673줄 한 파일**에 명단·회차·재촉문자·북마크 설치가 섞여 있고 `rounds`/`roster` delete가 여러 곳.

## 3. 분리 계획 (제안, 승인 후 PR 단위로)

원칙: **칩(`camp_tasks`)을 쓰는 코드는 한 모듈만**, 나머지는 그 모듈을 호출.

1. **PR-A 쓰기 게이트**: `assets/crm-tasks.js`(가칭) 하나에 `camp_tasks` 쓰기 함수(`putStep`·`skipStep`·`removeCycle`) 집약. 모든 delete/skip은 `company_id + cycle_on + step` 3개 키 필수, 범위 부족하면 거부. 동작 변화 없음.
2. **PR-B 삭제 가드**: `rounds`/`roster` delete 전에 "이 삭제가 영향 줄 칩 수"를 계산해 업체 1곳 범위만 허용, 다른 업체 칩 변화가 있으면 중단. (DB 쪽은 별도로 FK cascade 확인.)
3. **PR-C 일정 계산 단일화**: `campEvents` 순수 함수를 `crm-rounds.js`처럼 한 파일로 분리하고 `daily-digest`·`rn-import`에 `sync-*.js`로 복사(회차 규칙과 같은 방식) + 테스트가 동일 결과를 확인.
4. **PR-D `crm-camp.js` 분할**: 명단(`roster`) / 회차(`rounds`) / 문자 / 북마크 설치로 파일 분리(동작·화면 불변).
5. **회귀 테스트**: 업체 A를 수정(북마크·삭제·텍스트 재입력)해도 업체 B의 `camp_tasks`가 그대로임을 확인하는 `tests/cases/isolation.js` 추가(실제 DB 안 건드리는 `sb-stub`).

각 PR은 `node tests/run.js` 통과 + 바뀐 `/assets/*.js`는 `?v=` 올리고 `node scripts/asset-versions.js --write`.

## 4. 캘린더 보호 규칙 (2026-12-04 사용자 요청)

**캘린더 외 메뉴(문의함·업체·정산·문자·계정 등)를 고칠 때 캘린더 규칙은 절대 건드리지 않는다.**

- **모듈 경계**: 캘린더 규칙은 아래 파일에만 있다. 다른 메뉴 작업에서는 이 파일들을 수정하지 않는다.
  `assets/crm-calendar.js`, `crm-cal-recruit.js`, `crm-cal-contract.js`, `crm-cal-content.js`, `crm-rounds.js`, `supabase/functions/rn-import/*`, `daily-digest`의 일정 계산.
- **테이블 경계**: `camp_tasks`·`cal_marks`·`camp_holds`는 캘린더 전용. 다른 메뉴는 읽기만 하고 쓰지 않는다. `rounds`·`roster`·`companies.recruit_days/camp_*` 변경은 캘린더 규칙 영향 검토 후에만.
- **회귀 테스트**: `tests/cases/isolation.js`(분리 계획 5번)가 "캘린더 외 동작 후에도 `camp_tasks`·칩 표시가 그대로"임을 확인. CI(`tests.yml`)에서 항상 실행.
- **리뷰 체크**: PR이 위 파일·테이블을 건드리면 PR 설명에 '캘린더 영향'을 명시하고, 바뀐 `/assets/*.js`는 `?v=` 올림.

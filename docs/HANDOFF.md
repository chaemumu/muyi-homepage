# 인수인계 — CRM 수정 담당자용 (2026-12-04)

> 대상: 임시 수정 담당자(Claude로 코드 수정·PR만). **임시 이관이며 소유자가 나중에 회수한다.** 마스터 권한·소유권은 소유자(chaemumu)만 가진다.
> 먼저 읽을 것: 루트 `CLAUDE.md`(구조·핵심 규칙) → 이 문서 → `docs/camp-spec.md`(필요한 항목만 grep). 연동 맵·분리 계획은 PR #120 머지 후 `docs/`에 추가됨.

## 1. 지금 CRM은 어디에 있나
- 실제 CRM = **이 저장소 `muyi-homepage`** (`admin.html` + `assets/crm-*.js`, www.muyi.co.kr/admin). Supabase `pacyhanuwuizcxwoggen`이 유일한 백엔드.
- `chaemumu/muyi-crm`은 **사용 중단·보관**. 담당자에게 초대하지 않았고, 거기에 새 기능·함수·DB를 만들지 말 것.

## 2. 권한 범위
| 항목 | 담당자 | 소유자 |
|---|---|---|
| GitHub `muyi-homepage` | Write (브랜치 푸시·PR·머지) | Admin (설정·협업자 관리) |
| `main` 머지 | **PR로 직접 머지 가능**(소유자 승인 불필요, 소유자 요청). 직접 푸시 대신 PR 사용 | 가능 |
| Supabase `pacyhanuwuizcxwoggen` | **Read-only 권장**(코드 수정만이면 초대 생략 가능) | Owner |
| CRM 로그인 | **일반 직원 계정만** | 마스터 |
| 마스터 화면(정산·가져오기·계정 관리) | 접근하지 않음 | 사용 |
| 서비스 키·마스터 비밀번호·`sbp_` 토큰 | **공유 안 함** (채팅·커밋·PR에도 금지) | 보관 |

- 클라이언트에는 anon 키만. service_role 키는 Edge Function 환경변수에서만.
- Edge Function 배포·Secret 변경·DB 스키마 변경은 소유자와 먼저 상의.

## 3. 작업 규칙 (프로젝트 공통)
1. **모든 변경은 PR**로 올린다. `main` 직접 푸시 금지. 머지는 담당자가 직접 해도 되지만, **`tests.yml`이 통과한 뒤에만** 머지한다 (main 머지 = Vercel 자동 배포). PR 본문에 무엇을·왜 바꿨는지, UI 변경은 **스크린샷(데스크톱·모바일)** 첨부.
2. **요청된 부분만 수정**, 관련 없는 부분은 건드리지 않는다. 기존 구조 유지.
3. **캘린더 외 메뉴**(북마크·명단·정산 등)를 고칠 때는 캘린더 규칙·칩(`camp_tasks`, `cal_marks`, `campEvents` 등 일정 계산 코드)을 **절대** 건드리지 않는다. 영향이 불가피하면 실행 전 소유자 확인.
4. 가독성(글자 크기·대비)과 **모바일 대응** 우선.
5. **DB 삭제·대량 변경은 SQL 파일로 작성**하고 소유자가 SQL Editor에서 실행한다 (MCP 삭제 쿼리는 승인 창이 안 떠 타임아웃됨). 실행 전 대상 행을 `backups/*.json`으로 백업.
6. 요구가 모호하면 실행 전에 이해한 내용을 말하고 확인받는다.
7. 한국어로 짧게, 구현 우선.

## 4. 어기면 바로 티 나는 핵심 규칙 (요약 — 상세는 CLAUDE.md '핵심 규칙')
- 회차는 **북마크 실행 시에만 +1**. 달마다 +1/−1 계산 금지. 모집 칩 회차·모|완은 업체의 '지금 회차' 하나를 모든 달에 같게 표시.
- 추가·보충 명단은 회차를 늘리지 않고 명단만 붙임. 취소한 블로거는 '취소'로 저장.
- 지난 날짜는 옮기지 않음. 재계약 임박(계약 회차 − 진행 회차 ≤ 1)은 회차 빨간색 + [확인 완료].
- 새 명단이 기존 회차와 50% 이상 겹치면 새 회차 없이 글 링크만 합침(PR #115).
- 북마크 코드를 바꾸면 `bm` 숫자·rn-import 기준을 같이 올리고 '다시 설치' 안내.
- Supabase select는 1,000줄 상한 → `fetchAll`/`fetchIn`.
- 문자·카카오 **광고 안전장치(광고 표기·080·야간 차단·수신거부) 제거 금지**.
- 장애 감지(`assets/muyi-monitor.js`, `.github/workflows/health.yml`) **제거·우회·주기 완화 금지**. 폼 전송은 반드시 `fetch`로 `/functions/v1/contact` 호출.
- 마스터 전용 화면은 비밀번호 재확인(탭당 1회, 30분) 유지.

## 5. 개발·검증 절차
```bash
node tests/run.js            # 전체 (~10초). 일부만: node tests/run.js camp
```
- 바뀐 `/assets/*.js`는 `?v=N`을 올리고(부르는 곳 전부) `node scripts/asset-versions.js --write`. crm-camp v를 올리면 calendar v도 같이.
- `/assets/muyi-monitor.js?v=N` 태그는 `<head>`에 유지.
- 새 기능은 `tests/cases/*.js`에 테스트 추가. 쓰기는 `__writes`로 확인(실제 DB 안 건드림).
- PR·main 푸시마다 GitHub Actions `tests.yml`이 자동 실행됨 — 실패한 테스트를 건너뛰거나 끄지 말 것.
- 개발용 폴더는 `.vercelignore`에 추가(사이트에 노출 방지).

## 6. 코드 지도
`CLAUDE.md`의 '코드 지도' 표를 먼저 본다 (문의함 `admin.html`, 업체 `crm-companies.js`, 캘린더 `crm-calendar.js`·`crm-cal-*.js`, 발표 `crm-camp.js`, 북마크 서버 `supabase/functions/rn-import/`, 회차 규칙 `crm-rounds.js` 한 곳).

## 7. 소유자가 해야 할 설정 (1회)
- GitHub: Settings → Collaborators → `ki3790gg-create` **Write** 로 초대.
- GitHub `main` 보호(승인 필수)는 **걸지 않는다** — 담당자가 직접 머지. (원하면 나중에 Settings → Branches에서 추가)
- Supabase: 조직 Team → `ki3790gg@gmail.com` 을 **Read-only**로 초대(코드 수정만이면 생략 가능). Developer 이상·Owner/Administrator 금지.

## 8. 회수 방법 (소유자)
1. GitHub: Settings → Collaborators → `ki3790gg-create` → Remove. (진행 중인 PR은 머지 전 확인)
2. Supabase: Organization → Team → `ki3790gg@gmail.com` → Remove member.
3. 담당자용으로 만든 CRM 일반 직원 계정이 있으면 `inactive`로 전환(로그인 차단) 또는 삭제.
4. 담당자가 비밀번호·키를 받은 적이 없는지 확인. 의심되면 `main` 보호 규칙은 유지한 채 Supabase 키·Secret 교체.

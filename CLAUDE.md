# MUYI WEBSITE — CLAUDE CODE SYSTEM

## PROJECT TYPE
전환 중심 인터랙션 랜딩페이지 (단순 소개 사이트 금지)

---

## CORE GOAL (CRITICAL)

이 사이트의 목적은 단 하나다:

👉 방문자를 리드로 전환 → CRM으로 전달

---

## USER FLOW (반드시 유지)

[유입]
↓
Hero (관심 끌기)
↓
Problem (공감)
↓
Solution (신뢰)
↓
Proof (확신)
↓
CTA (행동)
↓
CRM 전송

---

## TECH STACK

- Single HTML (`index.html`)
- Three.js r128 (고정)
- GSAP 3.12.2 + ScrollTrigger
- Fonts:
  - Syne (헤딩)
  - DM Sans (영문)
  - Noto Sans KR (한글)

---

## DESIGN SYSTEM

### Color
- Main: #1E10C7 (Deep Blue) — 80%
- Point: #EE4E00 (Orange) — 20%

### Typography
- Bold / Large Heading
- 여백 최소화 (정보 밀도 높게)

---

## UI PRINCIPLES (CRITICAL)

❌ 금지:
- 카드형 레이아웃
- 정적인 섹션
- 단순 텍스트 나열

✅ 필수:
- 인터랙션 기반 UI
- 스크롤 스토리텔링
- hover / motion / transition 적극 사용
- 클릭 → 자연스러운 전환

---

## INTERACTION RULE

- 모든 주요 요소는 “움직임”이 있어야 한다
- 등장 애니메이션 필수
- ScrollTrigger 적극 활용
- Three.js는 Hero + 핵심 구간에만 집중 사용

---

## SECTION RULE

### 1. Hero
- 첫 화면에서 가치 전달
- 강한 메시지 + CTA 포함
- Three.js 인터랙션 유지

### 2. Problem
- 고객 문제를 직설적으로 표현
- 스크롤 기반 강조

### 3. Solution
- MUYI가 해결하는 방식
- 인터랙션으로 구조 표현

### 4. Proof
- 숫자 / 실제 사례 / 신뢰 요소
- 카운터 애니메이션

### 5. Services
- 나열 금지 → 흐름 기반 표현

### 6. Clients
- grayscale → hover color 유지

### 7. CTA (CRITICAL)
- 모든 섹션 하단에 CTA 존재
- 클릭 유도 강하게

---

## FORM / DATA FLOW (CRITICAL)

폼은 반드시 실제 작동해야 한다.

Flow:
[사용자 입력]
→ JS fetch (POST)
→ CRM API endpoint
→ 성공 / 실패 처리

필수 항목:
- 이름
- 연락처
- 문의 내용

UX:
- 로딩 상태 표시
- 성공 메시지
- 실패 시 재시도 안내

---

## DEV RULE (STRICT)

- index.html 단일 파일만 수정
- UI만 있고 기능 없는 상태 금지
- 기존 구조 유지하면서 개선
- Three.js 버전 변경 금지
- 코드 중복 금지 (DRY)

---

## PERFORMANCE RULE

- 불필요한 애니메이션 금지
- 초기 로딩 속도 유지
- Three.js 최적화 필수

---

## WORKFLOW (MANDATORY)

1. Plan 먼저 작성
2. todo.md 형태로 작업 정의
3. 승인 후 구현
4. 테스트 포함

---

## OUTPUT RULE

- 항상 전체 구조 기준으로 수정
- 부분 수정 금지
- 결과는 “전환 개선” 기준으로 판단

---

## QUALITY STANDARD

이 프로젝트는 일반 웹사이트가 아니다.

👉 “레드닷 수준 인터랙션 + 전환 퍼널” 기준

수준 낮으면 재설계한다.

---

## 운영 · 연동 (실제 구성 — 2026-11-12 기준)

> **영업 관리는 문의함(`/admin`) 하나로 한다.** 예전 MUYI CRM(`chaemumu/muyi-crm`, Supabase `npkpxlbcwmwlxqauevyv`)은
> 사용 중단·보관(일시정지). 그쪽 코드·함수·DB에 새 기능을 만들지 말 것. 최종 백업: 구글 드라이브 `MUYI CRM 백업`(2026-11-12).

### 프로젝트 구분
| 프로젝트 | 저장소 / 위치 | 용도 |
|---|---|---|
| MUYI 홈페이지 + 문의함 (이 저장소) | `chaemumu/muyi-homepage` → Vercel `muyi-homepage`, www.muyi.co.kr | 랜딩·문의 폼, 문의함(`/admin`) = 영업 관리 |
| MUYI Lab | 내부 대시보드 (이 저장소 아님) | 사내 UI 디자인 기준 |
| ~~MUYI CRM~~ | `chaemumu/muyi-crm` | **사용 중단(보관)** |

### 페이지
- 문의 폼이 있는 페이지: `index.html`, `b2b-marketing.html`, `public-sector.html`, `consult.html`, `expo-event.html`, `local-business.html`, `shortform-marketing.html`(숏폼 제작 의뢰, source `shortform-order`)
- 업종별 가이드(2026-11-27~, GEO·AEO용 — ai-visibility '추천' 질문 대응): `local-business` `#guide` 섹션(업종 탭, 주소 `#guide-<slug>`: restaurant·cafe·hair-salon·clinic·pilates·academy·franchise·naver-place) + `local-business` `#studio`(무이 스튜디오 영상 촬영: 촬영 종류·시작가·영상·FAQ + Service JSON-LD, 2026-11-27~, 내용 `STUDIO`) + `shortform-marketing` `#cost`(숏폼 제작 비용). 가격은 시작가만 공개(숏폼 20만 · 브랜드 필름 40만 · 광고 60만 · 행사 35만 원부터 — 뒤 셋은 크몽 최저 시작가 기준), 나머지는 '상담 후 안내'. **생성 구간**(`<!-- guide:… -->`): 내용은 `scripts/guides-data.js` → `node scripts/build-guides.js`(구간·FAQPage JSON-LD의 `#faq-g-` 질문만 다시 씀, 이미 있는 질문은 건너뜀). [무료 진단 신청] = 그 페이지 폼으로 이동 + 업종 버튼 선택. 공개된 사실·가격만 쓸 것(지어낸 수치 금지)
- IndexNow: 루트 `<키>.txt` + `scripts/indexnow.js` — `.github/workflows/indexnow.yml`이 main 푸시(페이지·sitemap·llms.txt) 후 운영 배포를 기다렸다가 sitemap 주소 전체를 Bing·네이버에 알림 (Actions에서 수동 실행도 가능)
- 구글 광고 리드 전환: `AW-11170573795/eEDoCKW5_rkdEOPbxc4p` (전환 액션 '홈페이지 무료진단 문의 (소상공인)') — local-business·shortform 폼 성공 시 발화, `transaction_id` = 폼 event_id
- 위 페이지 수정 시 `<head>`의 `/assets/muyi-monitor.js?v=N` 태그 유지 (수정하면 `v` 값 올리기 — `/assets`는 1년 캐시, 현재 v=2)
- `admin.html` = 문의함: 목록·상태·담당자·다음 연락일·상담 기록(채팅)·**사업자등록증**·광고 성과·CSV
- 문의함 디자인 v2(2026-11-20, admin.html `<style>` 끝 '디자인 v2' 블록): Linear 기본(촘촘·회색·선 최소) + Attio 컬러 배지. 강조색은 차분한 파랑 `--accent`(#4A50D6, 다크 #7F85F0) 하나 — 버튼·선택·링크·포커스. 주황 `--brand`는 로고·경고에만(`.btn.brand`도 파랑). 모듈 JS에서 색을 쓸 땐 `#1E10C7` 대신 `var(--accent)` (예외: 리뷰노트 북마크 창·일정 이미지 캔버스는 브랜드 #1E10C7). 메인(오늘 할 일) 인사 배너에 문어 캐릭터(`muyi-char.webp`, 할 일 없으면 `-idea`)

### Supabase (`pacyhanuwuizcxwoggen`) — 유일한 백엔드
- 문의 접수: 폼 → Edge Function `contact` → `contacts` insert + Resend 메일(info@muyi.co.kr) + 메타 CAPI
- `contacts` insert 트리거 → `notify-lead` → 카카오워크 🐙 문의 알림 방
- 장애 알림: `notify-alert` (카카오워크 🐙 방). `contact` 함수의 DB 저장·메일 실패·서버 오류 시 고객 이름·연락처 포함 발송
- 사업자등록증: `biz-ocr`(이미지 → Claude 추출, 저장 안 함, 관리자만, Secret `ANTHROPIC_API_KEY`)
  → 화면에서 확인·수정 → `business_registrations`(텍스트, RLS = `is_admin()`) + 비공개 버킷 `biz-docs/{contact_id}/{uuid}.webp`(흑백 압축본 ≈50KB)
- 백업: `backup-export`(헤더 `x-backup-key` = Secret `BACKUP_KEY`) ← 구글 Apps Script가 매일 03시 호출
  (코드 `backup/google-apps-script.js`, 드라이브 `MUYI 문의함 백업/db`(30일) + `files`(첨부·사업자등록증, 누적))
- 권한: `admins` 테이블에 있는 계정만 문의함 사용(`is_admin()`). anon은 `contact/` 경로 첨부 업로드만 가능(문의 insert는 `contact` 함수만)
- 업체 DB: 가망 = 출처 탭(매장 영업·박람회·홈페이지 문의), 박람회는 `expo_events`(행사·기간) + `founder_status`. 뿌러짐은 `archived` 보관.
  계약 업체 = `service_type`(체험단 패키지·프로젝트·ETC) × 상태. 애매한 건 `needs_review`+`review_reason` → 담당자가 [확인 완료]
- 정산(대표 전용, `assets/crm-settle.js`): `ledger`(매출 원장, 결제 등록 시 트리거로 자동 기록) · `settle_people`(김동환 60%, 4대보험 가입 보수 100만원) · `settlements`(월 확정) · `settle_prices`(정산계산기 실비 단가). RLS = `is_master()`
  월 정산 = 인센 합계 − 4대보험 가입 보수 → 3.3% 처리분(음수면 그대로 −표기), 원천세 = 3% + 0.3% 각 10원 절사
- 캘린더(`assets/crm-calendar.js`): 체험단 = 업체 매월 모집일(`recruit_days`) 기준 모집 → 발표 → 마감 → 2차마감(간격 `crm_settings.camp_offsets`, 2차마감은 마감 인원 부족 시 +7일), 완료·인원·날짜 변경은 `camp_tasks`. 계약 = 재계약일 + 실행 소진(남은 20% 이하)·수량 입력 14일 경과(`deliverables.updated_at`)
- 발표 도우미(`assets/crm-camp.js`, 캘린더 발표 팝업·[명단 변환]): 리뷰노트 엑셀 → 관리팀 TXT 명단(`rounds.cycle_on` + `roster`) · 점주 멘트 · 일정 이미지(canvas PNG) · 구글 캘린더 링크 · 블로거 가이드(`crm_settings 'guide_brand:<브랜드>'` + 지점 `guidelines` 체험단)
  Edge Function `camp-assist`(관리자만): nick(m.blog.naver.com nickName) · notes(신청메시지 → AI 특이사항, haiku) · posts(블로그 RSS에서 업체명 글 찾기)
  리뷰노트 명단 북마크(`rnGrab` in crm-camp.js, 2026-11-24~ 캠페인 화면 안에서: 주소 숫자가 API id와 달라 404/500 나던 문제 → 주소 숫자로 `/api/campaign?id=N`부터 바로(완료 캠페인 화면 `/users/campaigns/completed/N`에서 리뷰노트가 쓰는 것과 같은 번호, 2026-11-24 확인), 안 되면 내 캠페인 목록(advertiserCampaigns)에서 주소 숫자·화면 제목으로 찾고 못 찾으면 목록에서 고르기, 캠페인 날짜(dates: 리뷰노트 키 applyStartAt·applyEndAt·reviewEndAt)를 보내 rn-import v4가 모집 시작일과 가까운 모집 회차(±12일)를 고르고 발표(없으면 신청 마감일)·마감(리뷰 마감) 날짜를 달력에 반영. v5: 모집일 없는 진행 중 업체도 매칭(없으면 계약 끝난 업체까지 같은 이름만), 맞는 모집 회차가 없으면 모집 시작일로 직접 추가 회차를 만들고 회차 번호는 비움 → 결과 창 '회차 직접 입력' → 상세 우상단 회차에서 입력 — 다시 설치 필요, 2026-11-24~ 취소 블로거도: 취소 목록 주소 후보를 시도해 '취소/cancel' 행 추가 → `roster.cancelled`, rn-import v3가 상태 칸으로도 판별 — 바뀐 북마크는 [내 북마크 새로 만들기]로 다시 설치해야 적용): 리뷰노트에 로그인된 브라우저의 체험단 진행(캠페인) 화면에서만 클릭 → 그 캠페인 명단만(2026-11-20~, 다른 화면이면 안내만) → `/api/campaign/{id}/selectedApplies`(그 브라우저 로그인, 계정 저장 안 함) → Edge Function `rn-import`(verify_jwt=false, 개인 키 `rn_keys` sha256 확인)가 캠페인 제목으로 업체 매칭·최근 모집 회차·발표일 비면 오늘·닉네임·AI 특이사항 → `rounds`(`rn_campaign_id`로 중복 방지)+`roster` 저장. 결과 창에서 [CRM에서 점주 안내 열기](`admin#camp-업체_회차`) · 못 찾은 업체는 버튼으로 선택. 설치 = 명단 탭 [리뷰노트 북마크 설치](개인 키 생성, 새로 만들면 예전 북마크 정지). 붙여넣기(`MUYI-RN:`)는 예비
  북마크 회차 확인(2026-11-25~, rn-import v6 · 북마크 다시 설치 필요): 북마크를 누르면 먼저 preview로 업체 + '명단 없는 다음 회차'(명단 있는 회차 = 모집일 회차 + 마지막 계약 텍스트 회차, 그 최대 번호 + 1)만 받아 결과 창에 [N] 회차로 [저장] → 회차 입력·확인(이미 명단 있는 회차면 경고) 후 round_no와 함께 저장. 저장 회차 = 그 번호의 모집일 회차(rounds) → 모집 label이 그 번호인 회차 → 없으면 캠페인 날짜로 고른 회차에 번호 지정(모집 label도 그 번호). 이미 저장한 캠페인(rn_campaign_id)은 확인 없이 예전처럼 같음/갱신
  북마크 체험단 진행 상세 화면(2026-11-25~, `/users/campaigns/N`): 리뷰노트 '선정자 목록'(selectedApplies)이 막히거나(400) 비면 **화면 표에서 읽음**(`domRows`: 머리 칸 이름으로 이름·연락처·계정URL·링크주소·주소·일 방문·등급) — 표에 '선정하기/선정취소' 버튼이 있으면(모집 단계) '선정취소'가 붙은 줄 = 선정한 사람만. '선정인원 / 가능인원 a/b'에서 a<b면 '아직 선정 중' 확인. 확인 창 [업체 바꾸기] = 업체명 일부 입력 → rn-import v7 `search`(이름에 그 글자가 든 계약 업체, 진행 중 우선 — 하나면 회차 확인, 여러 개면 고르기). 리뷰노트 화면의 '회차' 드롭다운은 CRM 회차와 무관(회차는 확인 창에서 직접 입력). **마감일 = 리뷰노트 [일정 확인] 창 그대로**(2026-11-25~): 북마크가 그 버튼을 눌러 창 글자를 읽고 닫음(누른 뒤 새로 뜬 떠 있는 칸 중 '마감'+날짜 2개 이상 든 가장 작은 칸) → 모집(시작~끝)·발표·'마감' 줄(없으면 체험&리뷰 기간 끝) → `dates`로 그 값만 보냄(캠페인 정보 날짜와 안 섞음). 창을 못 찾으면 예전처럼 캠페인 정보. 확인 창에 '마감일 YYYY-MM-DD (일정 확인 창|캠페인 정보)'. 이미 저장한 캠페인을 다시 누르면 발표·마감 날짜만 고쳐짐
  북마크 회차 항상 확인 + 추가 명단(2026-11-26~, rn-import v8 · 북마크 다시 설치 필요): 이미 저장한 캠페인도 누를 때마다 회차 확인(지금 저장된 회차가 기본값, 다른 회차를 고르면 그 회차로 옮김). 회차 입력칸 = 드롭다운(1~N, '명단 있음'·'지금 저장' 표시) + 맨 아래 '＋ 추가 명단 생성'
  예전 북마크 안내(2026-11-27~, rn-import v9): 새 북마크는 요청에 `bm: 9`를 보냄. bm 없는 예전 북마크(회차 입력칸만, '추가 명단 생성' 없음)면 결과 문구 앞에 '⚠ 예전 북마크입니다 — 다시 설치' 안내. 북마크 코드를 바꿔 다시 설치가 필요하면 bm 숫자와 rn-import 기준을 같이 올릴 것 (배포 순서: 사이트 먼저 → 함수)
  보충 명단 + 취소 인원(2026-11-27~, rn-import v10 · bm: 10 · 북마크 다시 설치 필요): 회차 드롭다운 맨 아래 '＋ 보충 명단' = 추가 명단과 같은 저장(state '추가', 회차 안 늘림)인데 round_label 'N회차 보충', 마감일 없으면 그 회차 마감일 → 명단 탭 '추가 · 보충 명단'·달력 '보충' 칩. 취소한 블로거: 취소 목록 주소 후보 + 리뷰노트 화면이 이미 불러온 그 캠페인 주소(performance 기록, 취소자 탭을 열었으면 그 목록) + 화면 표의 '취소/포기' 상태 칸 → `__cancel` → `roster.cancelled`. 확인 창에 '취소 N명 같이 저장' 또는 '못 찾음 — 취소자 목록을 연 뒤 다시'
  회차 자동 +1(2026-11-27~, rn-import v11 · 북마크 재설치 불필요): 확인 창 기본 회차 = max(명단 있는 마지막 회차 + 1, 모집 달력 최근 회차(오늘+3일까지) 번호 — 그 회차가 '완'이거나 명단 있으면 +1), 상한 없음(용강림·가야국수 등 영구 지점도). 새 명단 저장(추가·보충·같은 캠페인 갱신 제외) = 그 모집 회차 `label` = 회차 + `phase` '모'. 고른 모집 회차가 이미 다른 번호(label 또는 명단 있는 회차)면 덮지 않고 다음 회차(캠페인 모집 시작일 > 다음 매월 모집일 > 오늘). 회차 계산(`fillRounds`·rn-import `roundOf`)은 업체 전체 모집 label·직접 추가 회차를 기준점·모집 수로 씀 → 모집·발표·마감·2차마감·오늘 업무·상세가 같은 번호
  추가 명단 = 회차를 새로 만들지 않고 명단 있는 마지막 회차에 명단만 붙임: `rounds` 행 state '추가'(cycle_on 없음 · recruit_on = 그 회차 모집일 · round_no 같음 · round_label 'N회차 추가' · deadline = 북마크 일정 마감일) + `roster`. 달력 마감 탭에 그 마감일 '추가' 칩(끌기 없음, 누르면 그 회차 상세). 발표 상세 ① 명단 탭: '관리팀 TXT 미리보기' 왼쪽 [추가명단 생성](붙여넣기 + 마감일, 북마크 명단이면 마감일 자동) · 아래 '추가 명단' 목록(TXT·번호 복사·삭제). 체크리스트·점주 안내에는 안 들어감
  추가·보충 명단 표시(2026-11-27~): [전체 회차 명단]에서 그 회차 명단 아래 점선 구분 + '추가 명단'(파랑)·'보충 명단'(주황) 배지 · 마감일 · 번호 복사, ① 명단 탭 아래 목록에도 블로거 표. 붙인 회차가 텍스트 회차(모집일 없음)라 `recruit_on`이 빈 추가 명단도 달력 마감 칩(마감일 이전 가장 최근 모집일로 묶음)·① 명단 탭(마감일이 모집일 ~ +45일)에 표시 — 예전엔 빠졌음. 명단 탭 [추가명단 생성]은 이제 recruit_on = 그 회차 모집일 없으면 지금 연 회차
  추가·보충 명단 따로 열기(2026-11-30~): 발표 상세 ① 명단 '회차 명단' 드롭다운에 '13회차 추가 명단 · 마감 M/D · N명' 항목(이 회차 본 명단 바로 아래) · 추가 명단 목록 [열기] · 달력 '추가' 마감 칩 = `open({xid})` → 그 명단만 + 그 마감일(p.deadline)로 점주 안내('N회차 추가 명단 마감일은')·일정표·체크리스트·재촉 문자, 머리에 '추가 명단 · 마감' 배지, [저장] = 그 추가 행 명단만. 팝업을 열었는데 이 모집일 회차 명단이 없고 같은 번호 텍스트 회차에만 있으면 바로 그 명단 표시(드롭다운을 옮겨야 보이던 문제)
  ④ 블로거 가이드 업체 주소·예약 번호 입력칸(2026-11-26~): 고치면 가이드 메시지에 바로, 칸을 벗어나면 `companies.address`·`store_phone` 저장
  예전 명단 텍스트 넣기(2026-11-25~, `rosterText`): [명단 변환] 머리 [예전 명단 텍스트 넣기](계약 업체 전체·종료 포함 검색) 또는 [전체 회차 명단] 머리 [명단 텍스트 넣기] → 업체 하나의 텍스트 파일(모든 회차)을 그대로 붙여넣기 → 회차 머리 '------1-----'(하이픈 사이 번호) 또는 'N회차' 줄로 회차 나눔 (머리 뒤 글자 허용: `---------7---------- 몇 팀 : 5팀`, 하이픈 비슷한 문자·한쪽 하이픈·세 줄 머리도) · '리뷰노트 마감일 ~ 12월 26일'처럼 '마감'+날짜 줄(또는 머리 바로 아래 날짜) = 그 회차 마감일(`rounds.deadline`, 연도 없으면 마지막 회차부터 거꾸로 앞 회차가 뒤보다 늦지 않게, 맨 끝은 오늘+60일 이내) · '몇 팀 :'·'리뷰기간 :' 줄은 건너뜀 · 탭 줄(엑셀): 전화·링크 있으면 칸마다, 없으면 첫 칸만('닉네임⇥미제출') · '재계약' 줄(또는 번호가 다시 작아짐)부터 새 계약 1회차 → 이름: 지난 계약 회차 'N-계약차수'(1-1, 2-1 …), 마지막 계약 'N회차' → 블로거 = 닉네임/이름/전화/블로그(+글 링크) 줄 → 미리보기 → 저장(`saveTxtRounds`) = `rounds`(cycle_on 없음, round_label, state 완료, import_key `txt:업체id:계약:회차` — import_key는 전체 유일) + `roster`(글 링크 있으면 done). 같은 import_key는 건너뜀(다시 붙여넣어도 안 겹침). 모집일 없는 회차라 달력·fillRounds·회차 이동 제안에는 안 쓰이고 [전체 회차 명단]·검색·브랜드 중복 표시에만
  ① 명단 탭 배치(2026-11-25~): 엑셀 끌어다 놓기 칸 없앰 → 그 자리(회차 명단 · 모집 팀 · 리뷰 기간 옆 '명단 넣기')에 북마크 명단 붙여넣기 칸 + [텍스트로 넣기], [리뷰노트 북마크 설치]는 아래 줄 '명단 없음'(인원) 옆
  상세 팝업(2026-11-20~): 탭 ① 명단 ② 점주 안내 ③ 일정표·캘린더 ④ 블로거 가이드(+[체험단 번호 복사]) ⑤ 명단 체크리스트 ⑥ 재촉 문자
  명단 체크리스트: 위에 필수·선택 키워드(노출 현황용, ④ 가이드의 `camp_info`) · 블로거별 완료 체크(`roster.done`) · 글 링크 입력(`post_url`, 넣으면 완료) 바로 저장 · 점주 완료 보고 문구(블로거마다 `닉네임(이름)` / 전화 / 리뷰 링크, 맨 아래 '감사합니다:)') + 옆에 노출 현황 문구(2026-11-30~, 두 박스 나란히·모바일 세로: '현재 노출 현황입니다!' + 필수 키워드(없으면 선택)마다 'X 1위,' / 마지막 '1위입니다.', 키워드 없으면 `[]`) · 전체/미완료 번호 복사(`010-…, 010-…`) · 취소 인원 표시. 완료 = done 또는 글 링크 있음. 리뷰노트에서 가져온 글 링크(reviewUrl)는 실제 후기라 완료로 침
  명단 탭 '회차 명단'(2026-11-25~) = 전체 회차(1~N, 최소 20) 드롭다운 + 예전 계약 텍스트 회차 — 고르면 그 회차로 이동: 모집일 회차에 명단 있으면 그 회차 상세 · 예전 텍스트 명단이면 그 명단 보기 · 명단 없는 모집일 회차는 그 상세로 이동만 · 아무것도 없는 회차는 빈 명단 보기. 보기 중 [저장] = 그 회차 행(모집일 없음, 없으면 import_key `txt:업체id:01:회차`로 새로)에만 저장 — 이 모집일 회차·달력·모집 label은 안 건드림. '이 회차' = 돌아가기. **두 버튼 분리(2026-11-25~)**: 명단 탭 '회차 명단' = 그 회차 정보로 이동만 · 우상단 회차 = 지금 진행 중인 이 회차 번호 설정(② 점주 안내 메시지용 +1, 모집 label·round_no·기준점 저장) — 이동 안 함. 명단 탭 [텍스트로 넣기] = 회차 머리가 있으면 회차별로 나눠 [회차별로 저장] — 지금 회차(마지막 계약 · 우상단 번호와 같은 회차)는 이 모집일 회차에, 나머지는 텍스트 회차로 — **전체 명단 덮어쓰기**(2026-11-25~): 이 업체의 텍스트 회차(모집일 없음)를 모두 지우고 새로 넣고 이 회차 명단도 바꿈(확인 1번, 북마크·모집일 회차 명단은 안 건드림) · 머리가 없으면 이 화면 명단으로 → [저장]
  명단 탭·우상단 회차를 바꾸면 점주 안내·완료 보고·이미지에 바로 반영(+1) + 모집 `label`·`rounds.round_no` 바로 저장
  상세 창은 바깥 클릭으로 안 닫힘(✕, 또는 입력 중이 아닐 때 Esc). 그 회차(모집일) 명단만 보여줌 — 북마크 명단이 다른 모집일에 붙어 있으면 명단 탭 [북마크 명단 불러오기](±60일, 직접 선택) → 저장 시 이 회차로 옮김 (2026-11-24~, 자동 ±35일 불러오기는 다른 회차 명단이 뜨던 원인이라 삭제)
  회차(2026-11-24~ 통일): 모집 달력 회차 = 모든 단계 칩(발표·마감·2차마감에도 번호) = 상세 우상단·명단 탭 '회차' = `rounds.round_no`. **메시지(점주 안내·완료 보고·일정 이미지·캘린더)에는 +1**. 규칙(`fillRounds`, rn-import v4 `roundOf` 동일): 모집 `label`('-' = 회차 없음) > 그 회차 rounds > 지난 명단 회차 + 그 뒤 모집 수 > `camp_round_done`@`camp_round_cycle` + 그 뒤 모집 수. 상세 우상단에서 회차를 바꾸면 label·round_no·기준점(camp_round_done/cycle) 저장(이동은 명단 탭 '회차 명단'에서만). [전체 회차 명단](상세 머리·② 점주 안내) = 모든 회차 명단 + 이름·닉네임·전화·블로그 검색. 같은 브랜드 전체 지점 명단에 같은 블로그 아이디가 있으면 닉네임 옆 '중복 N' · [전체 회차 명단] 검색은 같은 브랜드 다른 지점 명단도 같이 찾음(아래 '브랜드 다른 지점' 묶음, 지점·회차 표시) + 이 업체 블로거가 다른 지점에도 있으면(블로그 아이디·전화) '다른 지점 N'(2026-11-25~)
  ③ 일정표 이미지 색(2026-11-25~) = 파랑 한 톤: 모집(가장 연함) → 발표 → 체험+리뷰 → 마감(진한 남색 칸 + 빨간 ♥), 바탕 연한 회청색·흰 달력·빈 날짜 연회색 칸 (`draw()`의 `PAL`)
  관리팀 TXT·점주 안내 = 리뷰어마다 닉네임 / 이름 / 전화번호 / 블로그 링크 4줄. 점주 안내 머리 = "N회차 마감일은 [ M월 D일] 입니다."
  블로거 가이드 = 업체명·주소·예약 번호(업체 정보) + 체험 금액·필수/선택 키워드(`companies.camp_info`) + 확인 사항(지점 특이사항 → 브랜드 공통, '~확인 사항' 머리 없음(2026-11-27~) — 지점 특이사항이 없으면 브랜드 공통만). 버전(2026-11-24~) = 이름 붙인 한 묶음(`guidelines` 체험단 행: body=지점 특이사항, fields={title, price, must, opt, brand}) — 맨 위 [버전] 드롭다운으로 고르면 금액·키워드·특이사항·공통이 한 번에 바뀜, [버전 저장] 하나(업체 `camp_info`·브랜드 공통 현재본도 같이 갱신)
  재촉 문자 = 기간(일주일·6~2일·내일·당일) × 업체(직접 입력 + 자동 완성) → 문구 복사 + 글 안 올린 블로거 번호 복사 = ⑤ 체크리스트 미완료 (발송은 알리고 연동 후). 일정표 이미지는 바닥 안내 띠 없음
  2차마감 = 리뷰 재확인 용도: 2차마감 일정을 누르면 수정 요청 화면(`CRM_CAMP.fixReq`, 맨 위 회차 메모 = `camp_tasks` 2차마감 `memo`, 머리 [삭제] = skipped) — 회차 → 그 회차 블로거(명단이 없거나 명단에 없으면 '✎ 직접 입력' = 닉네임/이름/전화/블로그·글 링크 붙여넣기, 2026-11-25~ — 명단 없으면 저장이 막히던 문제. `review_fixes.round_id`·`roster_id` null, 이름·링크는 memo) → 사유(하단 태그 누락·생성형 이미지 사용·타 지점 언급, 여러 개 + 기타) + 메모 → 문구("안녕하세요 ~님! [업체] 의 리뷰 담당자입니다…")·번호 복사, [요청 저장] = `review_fixes`(RLS is_admin, [수정 완료] 체크). 머리에 🔍 링크 확인 · 발표 상세
  블로거 가이드 이전 버전: 브랜드 공통은 `crm_settings` 수정 시 트리거(`archive_guide_brand`)가 `guide_history`에 자동 보관, 지점 특이사항은 `guidelines` 저장 이력. 화면에 수정일·수정자 + [이전 버전]
  마감 확인(`closeCheck`, 캘린더 마감·2차마감 팝업 [🔍 링크 확인]): 블로거 RSS에서 업체명 글 자동 수집 → `roster.post_url` 저장 → 마감 인원 반영(부족하면 2차마감)
  체험단 단계 규칙(2026-11-17~): 모집은 혼자 움직임(발표·마감과 연동 없음). 발표는 날짜를 정해야 달력에 생김(오른쪽 '발표일 미정'에서 끌어 놓기, `camp_tasks` 발표 `due_on`), 추적 시작일(`camp_start`) 이전 회차만 모집일 + 간격.
  마감 = 발표 + (마감−발표 간격, 기본 14일), 발표를 옮기면 마감도 같이. 2차마감: 인원 부족 시 마감 +7일 자동(링크 확인) · 연장 [+14] = 마감 일정 자체를 +14일로 옮김(2026-11-24~, 2차마감 따로 안 만듦) → 이미 글 올린 블로거에게 '연장 해당 없음' 안내 문자(sms-send, 광고 아님)
  체험단 탭(2026-11-19~): [오늘 업무] = 그날 모집 | 발표 | 마감(2차마감 포함) 3열, 다음 근무일 전까지 쉬는 날도 같이(금 → 금·토·일, 연휴 전날 → 연휴 끝까지. ‹ › = 근무일 이동). **마감·2차마감 칸은 전날 달력분**(2026-11-27~, 그날 마감은 다음 근무일에 처리): 이전 근무일 ~ 어제(월 → 금·토·일, 연휴 다음날 → 연휴 전 근무일부터, 칸 머리 '11/27~11/29분') 휴무 = 주말 + 법정공휴일(`KR_HOL` in crm-calendar.js, 2026·2027 — 해마다 추가) + [⚙ 설정] 휴무일 설정(`crm_settings 'cal_offdays'` {off, work}: 특별 휴무 · 공휴일 출근일) · [모집·발표·마감·2차마감] = 그 단계 한 달 달력 + 목록. 오른쪽 패널 없음(모집일 미설정·간격은 [⚙ 설정])
  회차 굳힘 금지(2026-11-30~): 모집 팝업에서 모|완·모집 팀만 저장할 땐 label을 쓰지 않음(예전엔 자동 회차를 label로 굳혀서 앞 회차를 바꿔도 다음 달이 옛 번호로 남았음). 회차를 바꾸면(모집 팝업·상세 우상단·명단 저장) `CRM_CALENDAR.clearLater` = 그 뒤(오늘 이후) 모집 회차의 숫자 label을 지움(명단 있는 회차·'-'는 유지) → 모든 달·달력이 그 회차 기준 +1
  재계약 임박(2026-11-27~): 모집 칩 회차가 `계약 회차 − 진행 회차 ≤ 1`이면 회차 표시 빨간색 + 재계약·홀딩 칸 가운데 '재계약 임박' 칸에 표시(저장 안 함, 업체마다 오늘까지 가장 최근 모집 회차 기준 `renewSoon`, 누르면 모집 팝업). 모집 팝업 '가이드 복사' 왼쪽 빨간 [확인 완료] = `companies.camp_renew_ack`(그 계약 회차) → 빨간 표시·재계약 임박에서 빠짐, 계약 회차가 바뀌면 다시 대상
  선재계약·영구 지점(2026-11-27~): 모집 팝업 [선재계약] = 다음 계약 회차 + 계약일(`companies.camp_renew_next`·`camp_renew_next_on`, 업체 메모에 'M/D 선재계약 +N회' 기록) → 빨간 표시·재계약 임박에서 빠지고 칩에 '9/10+10'. 지금 계약 회차를 넘는 회차부터 새 계약 1회차로 표시하고, 그 첫 모집일이 오늘 이하가 되면 캘린더가 자동 갱신(계약 회차 자동이면 '지금 계약' = 선재계약일 이전 최근 계약 — 선재계약을 결제 등록해도 소진을 잡음, 2026-11-30~ · `applyPreRenew`: 그 모집 label = 1 · `camp_round_total` = 다음 계약 · 선재계약 비움 · `camp_renew_ack` 비움 · 메모 '선재계약 적용'). 계약 회차 0 = 영구 지점(용강림·가야국수, '영구 (회차 계속)' 옵션) = 회차 상한 없음·재계약 임박 대상 아님
  모집 보류 지점(2026-11-23~): 체험단 탭 단계 버튼 줄과 달력(또는 오늘 업무 3열) 사이 두 칸 — 재계약 · 홀딩/모집 보류. `camp_holds`(kind renew|hold, name, company_id(업체명이 계약 업체와 같으면 연결), note, RLS is_admin). 칸 아래 업체명(자동 완성)+메모 → Enter/추가, 누르면 수정(칸 옮기기·업체 상세), ✕ 빼기. 백업 포함
  모집 팝업(2026-11-23~, `recruitPopup`, 간결): [회차] / [계약 회차] [모집 팀] [모|완] 한 줄 + 가이드 머리 [확인 완료] [선재계약] [가이드 복사] (모집 팀 2026-11-27~ = 이번 회차 `camp_tasks` 모집 `target` + 그 회차 `rounds.teams`, 비우면 업체 `camp_teams`, 발표 상세 '모집 팀' 기본값), 모두 바로 저장. 회차 = `camp_tasks` 모집 `label`(바꾸면 그 회차 `rounds.round_no`도) · 계약 회차 = `companies.camp_round_total`(업체 공통, 비우면 자동 = 최근 계약 `period_months` + `extension_text` 개월 × 매월 모집 횟수) · 진행 = `phase`(모|완). 자동 값은 옵션 끝 '·자동'. 회차 자동 = `fillRounds`(저장 label > 그 회차 rounds > 지난 기준점 + 그 뒤 모집 수 > `camp_round_done` + 모집 수). 모집 칩 앞 '13완/15'. 발표일 칸 없음(발표 달력에서)
  발표·마감 삭제(2026-11-23~): 발표/마감 상세 머리 [삭제] = `camp_tasks` 그 단계 `skipped` → 발표 삭제는 그 회차 발표·마감, 마감 삭제는 마감만 달력·daily-digest(v10)에서 빠짐(모집·명단 유지). 그 달력에서 두 번 클릭/끌어 다시 넣으면 skipped 해제(`moveStep`)
  업체 메모(2026-11-24~): 캘린더 팝업(모집·발표/마감 상세·2차마감) 옆 '업체 메모' = `companies.camp_memo`(+`_at`·`_by`), 업체당 1개라 모든 팝업 공통, 입력하면 자동 저장. 모집 팝업에는 블로거 가이드 보기(버전 선택 → 그 버전 전체) + 드롭다운 맨 아래 '＋ 가이드 추가'(2026-11-25~: 고른 버전 내용으로 채운 창 → 버전 이름·금액·키워드·지점 특이사항·브랜드 공통 + 미리보기 → 저장 = 발표 상세 ④ [버전 저장]과 같은 `guidelines` 행 + 업체 `camp_info`·브랜드 공통 현재본 갱신 → 발표 상세 ④ 버전 목록에 바로 나옴). 발표 삭제 = 그 회차 마감도 skipped(마감은 발표와 별개로 표시 — 직접 넣은 마감은 발표가 없어도 보임, 마감 달력에 추가가 안 보이던 원인). 업체명이 진행 중 체험단 업체가 아니면 메모로 남기고 안내
  월 이동 ‹ › 는 달력 바로 위 줄(`monthBar`, 스크롤해도 위에 붙음). 일정 추가(두 번 클릭)는 모든 단계에서 추가만(상세 안 뜸). [오늘 업무]에서 '내 담당만'이 켜져 있으면 안내 줄 + [전체 보기]
  로그인 탭 넘김: 로그인은 탭마다(sessionStorage). 로그인 안 된 새 탭이 #해시(북마크 결과 링크 등)로 열리면 BroadcastChannel 'muyi-crm'으로 로그인된 CRM 탭이 대신 열고, 새 탭은 '이미 열려 있는 탭에서 열었습니다' (토큰은 공유 안 함)
  달력 다시 그리기: 팝업 닫을 때 `draw({ quiet: true })`(흐림 없음), 모집 보류 칸은 일정과 같이 먼저 불러온 뒤 교체(늦게 채워지며 달력이 튀던 문제)
  업체명 칩은 색·완료 체크 없음. 누르면 상세: 모집 = 발표일 정하기·[삭제](`recruitPopup`, 발표일 미정 업체도 여기서. 삭제 = 이번 회차만(`camp_tasks.skipped`, 직접 추가한 회차는 행 삭제) 또는 매월 그 날짜 모집 그만(`recruit_days`에서 뺌). daily-digest v8도 skipped 제외) · 발표/마감/2차마감 = 같은 상세(`openDetail` → crm-camp `open({extra})` 머리에 🔍 링크 확인 · +14 연장). 끌어서 날짜 변경. 많으면 … +n, [전체 보기]로 세로만 펼침
  칸 표시(세 달력 공통, `cal_marks`(cal·cat·day PK, filled, notes[]) RLS is_admin): 빈 곳 한 번 클릭 = 그날 그 분류 업무 완료(분류 색 배경, 팀 공유) · 두 번 클릭 = 업체명 입력(자동 완성) → 일정 추가 + 바로 상세 (체험단: 모집 = 그날 새 회차(추가만, 상세 안 뜸), 발표/마감/2차마감 = 그날 이전 최근 회차의 그 단계를 그날로(`addCamp`), 계약: 그날을 재계약일로(`addRenew`, 2026-11-24~ 상세 자동으로 안 뜸), 콘텐츠: 그날 등록 창). 업체명이 아니면 메모(누르면 수정·삭제). 모집일 규칙 밖에서 추가한 회차는 `camp_tasks` 행만으로 표시(adhoc). cat = 체험단 단계 / 계약 그룹 / 콘텐츠 채널(전체)
  같은 일정 규칙을 `daily-digest`(v7)도 씀. 계약 칩을 끌면 `next_renew_due` 변경. 콘텐츠는 여러 날 끌어야 등록 창(하루짜리는 [+ 콘텐츠 추가]). 사용법·기준은 상단 ⓘ(설정값으로 자동 생성). 오늘 날짜 = 날짜 줄 파란 띠(왼쪽 진한 줄 없음)
  무이 콘텐츠 달력(캘린더 3번째 탭): 자체 마케팅 제작 일정 `content_items`(제목·채널·상태 기획→촬영→편집→업로드 완료·기간·담당·링크). 날짜를 끌어 등록, 막대를 끌어 옮기기, 눌러서 수정 (구글 캘린더 방식)
  계약 캘린더 그룹: 전체(기본, 모든 상태의 재계약일을 상태색으로) · 진행 중 · 재계약 지남 · 홀딩 · 종료(뿌러짐) · 정보 없음(재계약일·결제일 비어 있음) — 표 정렬 가능
- 업체 화면(가망·계약) 같은 구조: 1단 구분(전체·출처/서비스) → 2단 상태 → 같은 필터. 가망 등록 종류: 매장 영업(네이버 링크·대표 연락처 필수) / 박람회 / 프로젝트 의뢰(`lead_source='project'`). 계약 업체 직접 등록 → 결제 등록. 업종 = 네이버 기준 토글(`CATS`)
  영업 담당은 마스터만 지정·변경: 화면 + DB 트리거 `guard_sales_owner`(로그인 사용자가 마스터가 아니면 등록 시 본인 고정, 수정 시 기존 유지)
- 전화번호: CRM 전체 `input[type=tel]` 자동 하이픈(`fmtPhone`, admin.html) · 주소: 다음 우편번호 검색(무료, `addrSearch`)
- 문자(`assets/crm-sms.js`, 가망 목록 [문자 보내기] · 업체 상세 [문자]): Edge Function `sms-send`(관리자만, 알리고 `send_mass`, Secret `ALIGO_API_KEY`·`ALIGO_USER_ID`·`ALIGO_SENDER`)
  광고 문자는 서버에서 강제: `(광고)` 표기 + 080 무료수신거부 문구(`crm_settings 'sms_config'`) + 밤 9시~아침 8시 차단. `sms_optout` 번호·중복·유선 자동 제외, 전부 `sms_logs` 기록 → **안전장치 제거 금지**(정보통신망법 50조)
  템플릿 `crm_settings 'sms_templates'`, `#{업체명}` 자동 치환
- 브랜드 이미지 `assets/brand/`: 로고(`muyi-logo-tagline*.png`, 일정 이미지용) · 캐릭터 4종(`muyi-char*.webp`, 빈 화면·오류·완료 안내에만 사용)
- 계정 관리(`assets/crm-accounts.js`, 사이드바 관리 > 계정 관리, 마스터 전용): 관리자 목록 · [재설정 메일](본인이 새 비밀번호 설정) · [임시 비밀번호](바로 변경, 8자 이상)
  Edge Function `admin-users`(verify_jwt=true, 서버에서 `admins.role='master'` 재확인, 대상은 `admins`에 있는 계정만)
  재설정 메일(2026-11-20~): Supabase 기본 메일 안 씀. Edge Function `pw-reset-mail`(verify_jwt=false)이 `generateLink(recovery)`로 링크를 만들고 Resend `noreply@muyi.co.kr`로 한국어 메일 발송. admins에 있는 이메일만, 같은 계정 1분 1통(`admins.reset_mail_at`). 받는 곳 = 로그인 이메일 + `admins.email`(실제 연락 메일) 둘 다 — 로그인 아이디 @muyi.co.kr(다음 스마트워크)은 실제 메일함이 없는 계정이 있어 메일이 사라짐(2026-11-20 유기림 미수신 원인). 링크는 로그인 계정 기준 공개 호출(로그인 화면 '비밀번호를 잊으셨나요?')은 항상 {ok:true}(계정 존재 노출 방지), 내부 호출(admin-users, 헤더 x-internal=service role)은 실제 결과
- 비밀번호 설정 화면(초대·재설정 링크): 이메일 읽기 전용 표시(브라우저 저장 비밀번호 갱신용 — 숨기면 예전 비밀번호가 계속 자동 입력돼 로그인 실패) + 확인 입력 + [보기]. 2026-11-19 유기림 로그인 반복 실패 원인
  재설정·초대 링크로 들어오면 localStorage `muyi-pw-pending`(사용자 id) → 새 비밀번호를 저장하기 전엔 앱에 못 들어감(새로고침·재방문 포함). 저장(updateUser) 후 바로 로그아웃(모든 기기) → 새 비밀번호로 직접 로그인 = Supabase 저장 확인. 설정 화면 [취소하고 로그인 화면으로] = 로그아웃
- `contact`는 POST만 처리: GET(구글 AdsBot 크롤링 등)=405, 본문 없음/깨짐=400 → 장애 알림 안 보냄 (2026-11-19, 가짜 '문의 처리 서버 오류' 알림 원인)
- AI 노출 모니터링(`assets/crm-ai.js`, 사이드바 관리 > AI 노출): Edge Function `ai-visibility`가 질문(`crm_settings 'ai_vis_questions'`)을 웹 검색 켠 ChatGPT·Gemini·Claude에 던져 '무이' 언급 여부·순위·인용 URL을 `ai_visibility`에 저장(RLS 읽기 `is_admin()`, 쓰기는 함수만). 모델·언급 정규식 `crm_settings 'ai_vis_config'`
  pg_cron 매주 월 KST 07:30 openai · 07:40 gemini · 07:50 claude → 08:10 `{report:true}` 마스터에게 카카오워크 1:1. 인증 = 헤더 `x-ai-vis-key`(`ai_vis_secret` 'cron', 서비스 역할만 읽음) 또는 관리자 로그인([지금 실행]). Secret `OPENAI_API_KEY`·`GEMINI_API_KEY` 없으면 그 엔진은 건너뜀
- `naver-place`: 네이버 지도 URL → 업체명·주소·전화·업종 (관리자만, 저장 안 함)
- 기타: `expo-gate`, `expo-copy`, `call-dispatch`(AI 1차 통화, 매분), `retell-webhook`, `capi-purchase`, `notify-assign`(담당 배정 1:1 알림), `daily-digest`(아침 요약 1:1), `meta-spend`
- `push-crm`: 옛 CRM 연동, 410 비활성 — 대시보드에서 삭제 대상

### 개발 도구 (2026-11-26~)
- **테스트**: `node tests/run.js` (전체 약 10초) · `node tests/run.js camp` (파일 이름 일부만). 가짜 Supabase(`tests/sb-stub.js`: `window.__SB_DATA` 픽스처, 쓰기는 `window.__writes`에만 기록 — 실제 DB 안 건드림) + Playwright. 북마크는 가짜 리뷰노트 화면·가짜 rn-import로 확인. 새 기능은 `tests/cases/*.js`에 테스트를 같이 추가
- **Edge Function 소스** = `supabase/functions/<이름>/` (verify_jwt는 `supabase/config.toml`). `scripts/fn.sh pull [이름…]` 배포본 내려받기 · `scripts/fn.sh deploy 이름` 저장소 파일로 배포 · `scripts/fn.sh diff 이름` 비교. 필요: Supabase 개인 액세스 토큰(`sbp_…`, 클라우드 세션은 환경 MUYI-CRM의 네트워크 비밀로 프록시가 넣어 줌). 함수를 고치기 전에 저장소에 없으면 먼저 pull
- `.vercelignore`: `supabase/`·`tests/`·`scripts/`는 사이트에 올리지 않음(함수 소스·테스트 공개 방지). 새 개발용 폴더도 여기에 추가. CLAUDE.md·todo.md·README.md·backup/ 등 내부 문서도 제외(2026-11-27, 그전엔 사이트에서 그대로 열렸음)
- **캐시 버전**(2026-11-27~): `/assets/*.js?v=N`을 고치면 v를 올리고(부르는 곳 전부) `node scripts/asset-versions.js --write` → `tests/asset-versions.json` 기록. 테스트(`versions`)가 '내용 바뀜 + v 그대로'·'부르는 곳마다 v 다름'을 잡음. crm-camp v를 올리면 crm-calendar.js 내용이 바뀌므로 calendar v도 같이 올릴 것
- **회차 번호 규칙 = `assets/crm-rounds.js` 한 곳**(2026-11-27~, `CRM_ROUNDS.roundNo`): 달력 `fillRounds`와 rn-import `roundOf`가 같은 함수를 씀. rn-import는 복사본 `supabase/functions/rn-import/rounds.js`(함수는 자기 폴더만 배포됨) → 고치면 `node scripts/sync-rounds.js` + crm-rounds v 올리기 + rn-import 배포. 테스트 `rounds`가 두 파일이 같은지·규칙을 확인. 남은 차이: 선재계약 회차 넘김(`applyPreRenew`)은 달력만, '기준 모집일 없는 camp_round_done' 마지막 단계(seen)도 달력만
- daily-digest 소스도 저장소에 있음(`supabase/functions/daily-digest/`, 2026-11-27 배포본 v12 그대로). 일정 규칙은 달력 campEvents와 따로 — 달력에서 직접 추가한 모집 회차(adhoc)는 아침 요약에 안 나옴
- **GitHub 자동 테스트**: `.github/workflows/tests.yml` — PR·main 푸시마다 `node tests/run.js`(Playwright 1.63.0). 정산 계산(`CRM_SETTLE.calc`)·문자 안전장치(`sms`)·마스터 화면(`master`)·회차(`rounds`) 테스트 포함
- **1,000줄 상한**: Supabase는 select 한 번에 최대 1,000줄. 많을 수 있는 조회(명단·회차 전체)는 `.limit(5000)` 대신 crm-camp.js `fetchAll`/`fetchIn`(1,000줄씩 range로 이어 읽기, order 필수). 가짜 Supabase도 1,000줄 상한을 흉내 냄
- 클라우드 환경 **MUYI-CRM**: `pacyhanuwuizcxwoggen.supabase.co` 허용(실제 함수 호출 확인용) + api.supabase.com 토큰

### 장애 감지 (제거·우회 금지)
- `assets/muyi-monitor.js`: `contact` / 첨부 업로드 요청 실패 시 브라우저에서 즉시 `notify-alert` 호출
- 폼 전송 코드를 바꿀 때도 `fetch`로 `/functions/v1/contact`를 호출해야 감시가 동작함
- `.github/workflows/health.yml`: 30분(매시 7·37분) 점검 — 홈페이지·문의함·DB·로그인·문의 접수 함수
  - 실패 시 `notify-alert` + GitHub 실패 메일(Supabase 자체 장애 대비 2차 경로)
  - Supabase Free 자동 일시정지 방지 역할도 겸함 → 삭제·주기 완화 금지

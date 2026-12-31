# MUYI WEBSITE — CLAUDE CODE SYSTEM

## 🥇 최우선 원칙: SEO · GEO · AEO (2026-12-16~)

> 모든 작업은 **검색(SEO)·AI 답변 노출(GEO·AEO)을 가장 먼저** 판단한다. 디자인·인터랙션과 충돌하면 SEO·GEO가 이긴다.
- 크롤러가 읽는 실제 텍스트(H1~H3·본문·FAQ)·메타·JSON-LD·sitemap·llms.txt를 해치는 변경 금지
- 새 섹션·페이지는 검색 의도(질문형)·구조화 데이터·내부 링크까지 같이 넣는다
- 속도(LCP·CLS)·모바일·접근성도 SEO 항목으로 본다

---

## 브랜드 표기 (2026-12-29 대표 결정)
- 영문 표기는 **소문자 `muyi`** (문장 첫머리·제목·메타·JSON-LD·OG 이미지 모두). `MUYI`·`muyi corp`로 쓰지 않음. 한글 `무이`·`무이코퍼레이션`은 함께 사용, 영문 법인명은 `muyi corporation`
- 예외로 `MUYI`를 남기는 곳: JSON-LD `alternateName`·llms.txt 이름 표기(예전 표기 인식용), 실제 기사 제목, 코드 식별자(`MUYI_…`), 로고 이미지. `tests/cases/brandname.js`가 확인
- 공식 인스타그램 = `@muyicorp_official`(화면 링크) + `@muyi_official_`(sameAs에만)

---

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
- 문의 폼이 있는 페이지: `index.html`, `public-sector.html`, `expo-event.html`, `local-business.html`, `studio.html`(영상 촬영 의뢰)
- **페이지 통합(2026-12-22~)**: 업종별 랜딩 8개(`/local-business/<slug>`)·`/shortform-marketing`·`/case-studies` 삭제. 업종은 `/local-business?biz=`(fnb·cafe·franchise·clinic·beauty·fitness·pro·edu) 한 페이지에서 보여 줌 — 내용 `scripts/landings-data.js`(`INDUSTRIES`·`VIEWS`·`CLIENTS`) → `node scripts/build-landings.js`가 `local-business.html`의 `<!-- biz:start -->` 구간을 씀. 옛 주소는 vercel.json 301(업종 → `?biz=`, 숏폼 → `/studio`, 사례 → `/#cases` = 메인 서비스별 사례 화면). 업종별 별도 페이지를 다시 만들지 말 것
- **메인 3D 안전장치(2026-12-31~)**: GSAP·Three.js는 `/assets/vendor/`(버전 고정, 자체 서버). 문의 폼 스크립트는 3D 코드보다 **앞의 별도 `<script>`** — 다시 합치지 말 것. 3D 파일 차단·WebGL 꺼짐·오류·5초 지연이면 `html.no-3d` + 모바일과 같은 세로 스크롤 화면(`NO3D`·`muyiStatic`). 확인 = `tests/cases/leadform.js`
- **개인정보처리방침 원본 = `assets/muyi-privacy.js` 한 곳**(메인·로컬·스튜디오·칼럼 공용, 2026-12-31~). 수집 항목·보내는 곳이 바뀌면 같이 고칠 것. 메타 제공은 **선택 동의**(`f-meta`, 기본 해제): 동의한 문의만 픽셀 Lead·CAPI 전송(`consents.meta`, `contact`는 false면 안 보냄)
- **`/local-business` = 리포트 견본형(C안, 2026-12-31~)**: 첫 화면 = 진단서 견본 + 상호명 한 칸 → 신청 화면. 순서 hero → `#diag`(견본 3장·업종 탭) → cred·creds → cases(파랑) → pain·solution → studio → faq → cta → guide → insights. 바탕은 밝은 색(`--bg` 흰색·`--surface` 회색, 글자용 주황은 `--brand-tx`)
  신청 화면 = `#cta`를 `html.apply`로 전체 화면에 띄운 것(폼은 하나뿐, 주소 `#apply`로 바로 열림, 뒤로가기 = 닫기). 페이지 안 `.js-scroll`·가이드 버튼은 전부 이걸 엶(`muyiApply`)
  무료 진단서 = **3항목(노출력·경쟁력·전환력)**, 5개 종목은 협력사용. 견본은 가상 매장(○○)·예시 숫자만 — 실제 매장명·수치·원본 PDF 금지. '광고비 누수·경쟁사 3곳·30일 체크리스트'는 실제로 주지 않는 것이라 쓰지 말 것(테스트 `guides`). 업종별 견본 이름·키워드 = `landings-data.js` `VIEWS[].sm`, 첫 화면 제목 = `VIEWS[].nm`
  폼 기본값 = 전화 없이(`f-call` 체크한 경우만 통화). 이메일로만 받으면 휴대폰 번호는 선택, 업종도 선택(미선택이면 type '업종 미선택')
- '통화 없이 리포트만' = 받을 방법(문자·카카오톡/이메일)을 묻고 "영업일 기준 2일 안" 안내. message 맨 앞 `[통화 없이 리포트만 요청] [받을 방법: …]`
- 업종별 가이드(2026-11-27~, GEO·AEO용 — ai-visibility '추천' 질문 대응): `local-business` `#guide` 섹션(업종 탭, 주소 `#guide-<slug>`: restaurant·cafe·hair-salon·clinic·pilates·academy·franchise·naver-place) + `local-business` `#studio`(무이 스튜디오 영상 촬영: 촬영 종류·시작가·영상·FAQ + Service JSON-LD, 2026-11-27~, 내용 `STUDIO`). 영상 비용은 `/studio#kinds`. 가격은 시작가만 공개(숏폼 올인원 29.7만 · 브랜드 홍보영상 198만(둘 다 VAT 포함, 2026-12-22~)부터. 광고 영상·행사 스케치는 구성 재정비 중이라 가격·상품으로 쓰지 않음), 나머지는 '상담 후 안내'. **생성 구간**(`<!-- guide:… -->`): 내용은 `scripts/guides-data.js` → `node scripts/build-guides.js`(구간·FAQPage JSON-LD의 `#faq-g-` 질문만 다시 씀, 이미 있는 질문은 건너뜀). [무료 진단 신청] = 그 페이지 폼으로 이동 + 업종 버튼 선택. 공개된 사실·가격만 쓸 것(지어낸 수치 금지)
- 칼럼 업종 분류(2026-12-21~): `landings-data.js` `ARTICLES[].tags`(키 = `TOPICS`) → `/insights` 업종 필터 + `local-business`(?biz=)·메인 문의 아래 '최신 칼럼 3개' 카드. 손으로 쓰는 두 페이지는 `<!-- insights:start -->` 구간만 `build-landings.js`가 씀. 규칙 `docs/weekly-column.md`
- B2B 페이지(`b2b-marketing`)는 2026-12-03 삭제 → `/b2b-marketing`·`/enterprise`는 메인(/)으로 301. "엔터프라이즈" = 메인 페이지
- 네이버 애널리틱스(`assets/muyi-track.js`, 페이지별 `MUYI_NAVER_WA`): 메인 `1ff79846bc86080` · local-business `1ff7979f9735e70`
- Microsoft Clarity(2026-12-04~, 같은 `muyi-track.js`가 load 후 async): 페이지별 `MUYI_CLARITY_ID`=`znk8kp92ug` — 메인·local-business·studio·insights·public-sector·expo-event·brochure (brand·admin 제외)
- IndexNow: 루트 `<키>.txt` + `scripts/indexnow.js` — `.github/workflows/indexnow.yml`이 main 푸시(페이지·sitemap·llms.txt) 후 운영 배포를 기다렸다가 sitemap 주소 전체를 Bing·네이버에 알림 (Actions에서 수동 실행도 가능)
- 구글 광고 리드 전환: `AW-11170573795/eEDoCKW5_rkdEOPbxc4p` (전환 액션 '홈페이지 무료진단 문의 (소상공인)') — local-business·studio 폼 성공 시 발화, `transaction_id` = 폼 event_id
- 위 페이지 수정 시 `<head>`의 `/assets/muyi-monitor.js?v=N` 태그 유지 (수정하면 `v` 값 올리기 — `/assets`는 1년 캐시, 현재 monitor v=3 · track v=5)
- `muyi-track.js`·`muyi-monitor.js`는 **압축본**(2026-12-21~, Semrush 경고 대응). 고칠 땐 원본 `scripts/src/<이름>.js` → `node scripts/minify-assets.js` → v 올리기 + `node scripts/asset-versions.js --write`. `assets/` 쪽을 직접 고치지 말 것
- **CRM 설치 앱(PWA, 2026-12-31~)**: `crm.webmanifest`(이름 MUYI CRM·standalone·`/admin#content`로 시작) + `crm-sw.js`(저장 없음·네트워크만 — 예전 일정이 보이면 안 되므로 캐시 추가 금지) + 아이콘 `assets/icons/crm-icon-*.png`. 설치 앱(`html[data-app="1"]`)은 **콘텐츠 캘린더(#content) 하나만** 보임(다른 메뉴·메모·체크리스트·🔔 숨김, 폰에선 날짜 탭 시트·스와이프 `IS_PHONE`) — 체험단·문의함·PC·일반 브라우저는 그대로. 설치 앱에서만 로그인 유지(localStorage, `IS_APP`), 일반 브라우저는 그대로 탭 세션. 폰 세로 화면 CSS는 `admin.html` 끝 '폰 세로 · 설치 앱 화면' 블록(레이아웃·글자·터치 영역만, 일정 계산은 안 건드림). 테스트 `pwa`
- `admin.html` = 문의함: 목록·상태·담당자·다음 연락일·상담 기록(채팅)·**사업자등록증**·광고 성과·CSV
  상담 기록(2026-12-18~): 결과 버튼은 부재(카톡·문자는 무응답)·거절만. 내용을 적고 [기록 저장] = 연결된 것(기록은 '통화성공'/'답장'으로 남아 컨택 수·연결률 집계 그대로)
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
- **DB 삭제는 마스터 전용**(2026-12-18~): `companies`·`company_events`·`contracts`에 RESTRICTIVE DELETE 정책 `is_master()`. `contacts`·`contact_events`는 DELETE 정책 자체가 없어 앱에서 아무도 못 지움. 새 테이블에 삭제를 열 때도 마스터만
- 업체 DB: 가망 = 출처 탭(매장 영업·박람회·홈페이지 문의), 박람회는 `expo_events`(행사·기간) + `founder_status`. 뿌러짐은 `archived` 보관.
  **문의함 = 인바운드 DB, 가망 업체 = 아웃바운드 DB**(2026-12-18~). 고객이 직접 남긴 신청·문의는 문의함(`contacts`)에만 쌓는다.
  박람회 이벤트(/expo-event 인스타그램 홍보 `expo-event` · 계정 진단 `expo-diagnosis`): 문의함에만. 유입 카테고리 = `muyi_expo`(`EXPO_CHANNEL`, 표시 'muyi_expo → … 신청', `EXPO_SOURCES`). 문의함 양식으로만 표시: 목록 = 연락처 · 업체명, 문의 내용 = `expoSummary`(프로그램·업체·박람회·진단 종류·인스타 + '상세는 메일 확인') — 홍보 문구·이미지·진단 답변 원문은 메일에서 봄. 2026-12-17에 만든 가망 자동 등록 트리거(`lead_from_expo_event`)는 2026-12-18 삭제 — 그때 생긴 가망(`lead_source='expo-event'`)은 남아 있음(삭제는 마스터 판단). `contact`는 진단 신청을 meta `{expo, instagram, place_url, diag, consents}`로 저장, 메일 제목 `[무이-Expo Event] 계정 진단 · 업체 · 박람회`(홍보는 `[무이-Expo Event] 인스타그램 홍보 · …`), 담당자 CC
  문의함 상태는 문의함 안에서만 움직임: 신규·부재·상담중 = [진행중], 계약·종료 = [종료 보관함], 광고 = 광고 탭. 가망·계약 업체로 옮겨지지 않음(계약 시 메타 전환 전송·변경 기록만)
  계약 업체 = `service_type`(체험단 패키지·프로젝트·ETC) × 상태. 애매한 건 `needs_review`+`review_reason` → 담당자가 [확인 완료]
- 정산(대표 전용, `assets/crm-settle.js`): `ledger`(매출 원장, 결제 등록 시 트리거로 자동 기록) · `settle_people`(김동환 60%, 4대보험 가입 보수 100만원) · `settlements`(월 확정) · `settle_prices`(정산계산기 실비 단가). RLS = `is_master()`
  월 정산 = 인센 합계 − 4대보험 가입 보수 → 3.3% 처리분(음수면 그대로 −표기), 원천세 = 3% + 0.3% 각 10원 절사
  세금계산서(2026-12-02~): 정산 > 매출 원장 [세금계산서 올리기] — PDF·이미지는 Edge Function `tax-ocr`(마스터만, verify_jwt, Secret `ANTHROPIC_API_KEY`), XML은 브라우저에서 직접 파싱 → 확인 화면 → `tax_invoices`(RLS `is_master()`, 원본은 비공개 버킷 `tax-docs`) 저장 + 금액·업체 일치 결제 건에 연결(`ledger.tax_invoice`='완료'). 승인번호 중복은 건너뜀
- **체험단·캘린더·발표 도우미·리뷰노트 북마크 상세 명세는 `docs/camp-spec.md`** (grep으로 필요한 항목만. 항목마다 날짜·버전 이력 있음). 아래 '코드 지도'와 '핵심 규칙'만 먼저 볼 것
- 업체 화면(가망·계약) 같은 구조: 1단 구분(전체·출처/서비스) → 2단 상태 → 같은 필터. 가망 등록 종류: 매장 영업(네이버 링크·대표 연락처 필수) / 박람회 / 프로젝트 의뢰(`lead_source='project'`). 계약 업체 직접 등록 → 결제 등록. 업종 = 네이버 기준 토글(`CATS`)
  영업 담당은 마스터만 지정·변경: 화면 + DB 트리거 `guard_sales_owner`(로그인 사용자가 마스터가 아니면 등록 시 본인 고정, 수정 시 기존 유지)
- 전화번호: CRM 전체 `input[type=tel]` 자동 하이픈(`fmtPhone`, admin.html) · 주소: 다음 우편번호 검색(무료, `addrSearch`)
- 문자(`assets/crm-sms.js`, 가망 목록 [문자 보내기] · 업체 상세 [문자]): Edge Function `sms-send`(관리자만, 알리고 `send_mass`, Secret `ALIGO_API_KEY`·`ALIGO_USER_ID`·`ALIGO_SENDER`)
  광고 문자는 서버에서 강제: `(광고)` 표기 + 080 무료수신거부 문구(`crm_settings 'sms_config'`) + 밤 9시~아침 8시 차단. `sms_optout` 번호·중복·유선 자동 제외, 전부 `sms_logs` 기록 → **안전장치 제거 금지**(정보통신망법 50조)
  템플릿 `crm_settings 'sms_templates'`, `#{업체명}` 자동 치환
- 카카오(2026-12-02~, 문자 창 위 탭 [카카오 친구톡/알림톡]): Edge Function `kakao-send`(`supabase/functions/kakao-send/`, 관리자만, 알리고 카카오 API). Secret `KAKAO_SENDER_KEY`(발신 프로필 키) + 문자와 같은 `ALIGO_*`. **실발송 스위치 `crm_settings 'kakao_config'.enabled`(기본 꺼짐)** — 꺼져 있으면 테스트(내 번호 1건)만. 친구톡 = 광고(광고 표기·080·야간 차단 강제), 알림톡 = 승인 템플릿 코드(`kakao_config.tpls`)만·광고 문구 금지. 수신거부·중복·휴대폰 아님(0507 안심번호 포함) 제외, 기록은 `sms_logs`(msg_type FT/AT)
- 브랜드 이미지 `assets/brand/`: 로고(`muyi-logo-tagline*.png`, 일정 이미지용) · 캐릭터 4종(`muyi-char*.webp`, CRM에선 빈 화면·오류·완료 안내에만 사용). 칼럼(/insights, 2026-12-21~)은 문오(남, 묻는 쪽)·문아(여, 답하는 쪽) 대화에 작은 사본 `assets/insights/char/` 사용 — 형식은 `docs/weekly-column.md` 3-0
- 계정 관리(`assets/crm-accounts.js`, 사이드바 관리 > 계정 관리, 마스터 전용): 관리자 목록 · [재설정 메일](본인이 새 비밀번호 설정) · [임시 비밀번호](바로 변경, 8자 이상)
  Edge Function `admin-users`(verify_jwt=true, 서버에서 `admins.role='master'` 재확인, 대상은 `admins`에 있는 계정만)
  재설정 메일(2026-11-20~): Supabase 기본 메일 안 씀. Edge Function `pw-reset-mail`(verify_jwt=false)이 `generateLink(recovery)`로 링크를 만들고 Resend `noreply@muyi.co.kr`로 한국어 메일 발송. admins에 있는 이메일만, 같은 계정 1분 1통(`admins.reset_mail_at`). 받는 곳 = 로그인 이메일 + `admins.email`(실제 연락 메일) 둘 다 — 로그인 아이디 @muyi.co.kr(다음 스마트워크)은 실제 메일함이 없는 계정이 있어 메일이 사라짐(2026-11-20 유기림 미수신 원인). 링크는 로그인 계정 기준 공개 호출(로그인 화면 '비밀번호를 잊으셨나요?')은 항상 {ok:true}(계정 존재 노출 방지), 내부 호출(admin-users, 헤더 x-internal=service role)은 실제 결과
- 비밀번호 설정 화면(초대·재설정 링크): 이메일 읽기 전용 표시(브라우저 저장 비밀번호 갱신용 — 숨기면 예전 비밀번호가 계속 자동 입력돼 로그인 실패) + 확인 입력 + [보기]. 2026-11-19 유기림 로그인 반복 실패 원인
  재설정·초대 링크로 들어오면 localStorage `muyi-pw-pending`(사용자 id) → 새 비밀번호를 저장하기 전엔 앱에 못 들어감(새로고침·재방문 포함). 저장(updateUser) 후 바로 로그아웃(모든 기기) → 새 비밀번호로 직접 로그인 = Supabase 저장 확인. 설정 화면 [취소하고 로그인 화면으로] = 로그아웃
- `contact`는 POST만 처리: GET(구글 AdsBot 크롤링 등)=405, 본문 없음/깨짐=400 → 장애 알림 안 보냄 (2026-11-19, 가짜 '문의 처리 서버 오류' 알림 원인)
- AI 노출 모니터링(`assets/crm-ai.js`, 사이드바 관리 > AI 노출): Edge Function `ai-visibility`가 질문(`crm_settings 'ai_vis_questions'`)을 웹 검색 켠 ChatGPT·Gemini·Claude에 던져 '무이' 언급 여부·순위·인용 URL을 `ai_visibility`에 저장(RLS 읽기 `is_admin()`, 쓰기는 함수만). 모델·언급 정규식 `crm_settings 'ai_vis_config'`
  pg_cron 매주 월 KST 07:30 openai · 07:40 gemini · 07:50 claude → 08:10 `{report:true}` 마스터에게 카카오워크 1:1. 인증 = 헤더 `x-ai-vis-key`(`ai_vis_secret` 'cron', 서비스 역할만 읽음) 또는 관리자 로그인([지금 실행]). Secret `OPENAI_API_KEY`·`GEMINI_API_KEY` 없으면 그 엔진은 건너뜀
- `naver-place`: 네이버 지도 URL → 업체명·주소·전화·업종 (관리자만, 저장 안 함)
- 기타: `expo-gate`, `expo-copy`, `call-dispatch`(AI 1차 통화 — **2026-12-31 기능 중단**, `contact`가 더는 예약하지 않음), `retell-webhook`, `capi-purchase`, `notify-assign`(담당 배정 1:1 알림), `daily-digest`(아침 요약 1:1), `meta-spend`
- `push-crm`: 옛 CRM 연동, 410 비활성 — 대시보드에서 삭제 대상

### 코드 지도 (어디를 고치나 — 먼저 여기서 찾고, 파일은 그 함수 주변만 읽을 것)
| 하고 싶은 일 | 파일 · 위치 |
|---|---|
| 문의함(목록·상태·상담 기록·사업자등록증) | `admin.html` 인라인 스크립트(`render`·`panelRow`·`bizSection`·`showPage`·`routeFromHash`·오늘 할 일 `renderToday`) |
| 업체 화면(가망·계약) | `assets/crm-companies.js` · 가져오기 `crm-import.js` · 정산 `crm-settle.js` · 문자 `crm-sms.js` · 계정 `crm-accounts.js` · AI 노출 `crm-ai.js` |
| 캘린더 코어(공통 헬퍼·휴무일·`campEvents` 일정 계산·`fillRounds` 회차·`draw`·`mount`·체험단 탭 `campView`·끌기 `moveRecruit`/`moveStep`·`renewSoon`) | `assets/crm-calendar.js` — 아래 파일은 코어가 불러와 자기 헬퍼(`CRM_CAL` 객체)를 넘겨 실행함 — 전역 공유 금지(스크립트가 두 번 실리는 경우 있음) |
| 캘린더 모집 팝업 `recruitPopup` · 재계약/홀딩 보드 `holdBoard` | `assets/crm-cal-recruit.js` |
| 캘린더 계약 탭 `contractView` | `assets/crm-cal-contract.js` (`execAlerts`는 코어) |
| 사이드바 [캘린더](`#content`) 콘텐츠 달력 `contentView` · `itemModal` | `assets/crm-cal-content.js` |
| 발표 상세 팝업(① 명단 ~ ⑥ 재촉 문자) | `assets/crm-camp.js` `open()` (한 함수 안에 탭별 구역) |
| 리뷰노트 북마크(브라우저 쪽) | `crm-camp.js` `rnGrab`(북마크로 직렬화됨 — 바깥 변수 참조 금지) · 설치 `rnInstall` · 확인 창 안 |
| 북마크 서버 | `supabase/functions/rn-import/index.ts`(요청: preview/search/저장) · `merge.js`(명단 합치기 `RN_MERGE.mergeRoster`) · `rounds.js`(회차 규칙 복사본) |
| 회차 번호 규칙 | `assets/crm-rounds.js` `CRM_ROUNDS.roundNo` 한 곳 → `node scripts/sync-rounds.js`로 rn-import 복사 |
| 예전 명단 텍스트 붙여넣기 | `crm-camp.js` `parseRosterText`·`saveTxtRounds`·`rosterText` |
| 2차마감 수정 요청 · 링크 확인 | `crm-camp.js` `fixReq` · `closeCheck` |
| 아침 요약 | `supabase/functions/daily-digest/` (달력 `campEvents`와 규칙 따로) |
| 테스트 | `tests/cases/*.js` (leadform(메인·로컬 문의 흐름)·calendar·camp·bookmark·merge·rounds·guides·sms·settle·master·versions), 가짜 DB `tests/sb-stub.js` |

### 핵심 규칙 (어기면 사용자가 바로 알아챔)
- **회차는 북마크 실행 시에만 +1.** 달마다 +1/−1 계산 금지 — 모집 칩 회차·모|완은 업체의 '지금 회차' 하나를 모든 달에서 같게 표시(`fillRounds`/`CRM_ROUNDS.roundNo`)
- **추가·보충 명단은 회차를 늘리지 않고** 명단만 붙임(`rounds` 행 state '추가', round_label 'N회차 추가|보충')
- **취소한 블로거는 '취소'로 저장**(`roster.cancelled`), 한 번 표시되면 유지
- **수기로 넣은 발표는 북마크가 덮어씀**(발표일 ±3일의 다른 회차 발표는 skipped로 — 중복 칩 안 생김)
- **지난 날짜는 옮기지 않음**(끌기·모집일 변경이 이미 지난 회차의 발표·마감 날짜를 건드리지 않음)
- **재계약 임박(계약 회차 − 진행 회차 ≤ 1) = 회차 빨간색** + '재계약 임박' 칸, [확인 완료]로 끔. 영구 지점(계약 회차 0)은 대상 아님
- 북마크 코드를 바꾸면 `bm` 숫자·rn-import 기준을 같이 올리고 '다시 설치' 안내 (사이트 먼저 → 함수 배포)
- Supabase select는 1,000줄 상한 → `fetchAll`/`fetchIn` 사용. 쓰기는 반드시 테스트(`__writes`)로 확인
- 클라우드 세션 rn-import 배포: `scripts/fn.sh`는 토큰이 막힘 → Supabase MCP `deploy_edge_function`에 index.ts·merge.js·rounds.js 세 파일(verify_jwt=false)
- 리팩터는 동작·화면 불변: `node tests/run.js` 전부 통과 + 바뀐 `/assets/*.js`는 `?v=` 올리고 `node scripts/asset-versions.js --write`

### 개발 도구 (2026-11-26~)
- **테스트**: `node tests/run.js` (전체 약 10초) · `node tests/run.js camp` (파일 이름 일부만). 가짜 Supabase(`tests/sb-stub.js`: `window.__SB_DATA` 픽스처, 쓰기는 `window.__writes`에만 기록 — 실제 DB 안 건드림) + Playwright. 북마크는 가짜 리뷰노트 화면·가짜 rn-import로 확인. 새 기능은 `tests/cases/*.js`에 테스트를 같이 추가
- **Edge Function 소스** = `supabase/functions/<이름>/` (verify_jwt는 `supabase/config.toml`). `scripts/fn.sh pull [이름…]` 배포본 내려받기 · `scripts/fn.sh deploy 이름` 저장소 파일로 배포 · `scripts/fn.sh diff 이름` 비교. 필요: Supabase 개인 액세스 토큰(`sbp_…`, 클라우드 세션은 환경 MUYI-CRM의 네트워크 비밀로 프록시가 넣어 줌). 함수를 고치기 전에 저장소에 없으면 먼저 pull
- `.vercelignore`: `supabase/`·`tests/`·`scripts/`는 사이트에 올리지 않음(함수 소스·테스트 공개 방지). 새 개발용 폴더도 여기에 추가. CLAUDE.md·todo.md·README.md·backup/ 등 내부 문서도 제외(2026-11-27, 그전엔 사이트에서 그대로 열렸음)
- **캐시 버전**(2026-11-27~): `/assets/*.js?v=N`을 고치면 v를 올리고(부르는 곳 전부) `node scripts/asset-versions.js --write` → `tests/asset-versions.json` 기록. 테스트(`versions`)가 '내용 바뀜 + v 그대로'·'부르는 곳마다 v 다름'을 잡음. crm-camp v를 올리면 crm-calendar.js 내용이 바뀌므로 calendar v도 같이 올릴 것
- **회차 번호 규칙 = `assets/crm-rounds.js` 한 곳**(2026-11-27~, `CRM_ROUNDS.roundNo`): 달력 `fillRounds`와 rn-import `roundOf`가 같은 함수를 씀. rn-import는 복사본 `supabase/functions/rn-import/rounds.js`(함수는 자기 폴더만 배포됨) → 고치면 `node scripts/sync-rounds.js` + crm-rounds v 올리기 + rn-import 배포. 테스트 `rounds`가 두 파일이 같은지·규칙을 확인. 남은 차이: 선재계약 회차 넘김(`applyPreRenew`)은 달력만, '기준 모집일 없는 camp_round_done' 마지막 단계(seen)도 달력만
- daily-digest 소스도 저장소에 있음(`supabase/functions/daily-digest/`, 2026-11-27 배포본 v12 그대로). 일정 규칙은 달력 campEvents와 따로 — 달력에서 직접 추가한 모집 회차(adhoc)는 아침 요약에 안 나옴
- **GitHub 자동 테스트**: `.github/workflows/tests.yml` — PR·main 푸시마다 `node tests/run.js`(Playwright 1.63.0). 4묶음(`SHARD=1/4`~`4/4`)으로 동시에 돌고, 모두 통과해야 `test`가 통과 — 병합은 `test` 통과 뒤에만. 작업 중엔 고친 부분 테스트만 돌리고 전체는 GitHub에서 한 번. 정산 계산(`CRM_SETTLE.calc`)·문자 안전장치(`sms`)·마스터 화면(`master`)·회차(`rounds`) 테스트 포함
- **1,000줄 상한**: Supabase는 select 한 번에 최대 1,000줄. 많을 수 있는 조회(명단·회차 전체)는 `.limit(5000)` 대신 crm-camp.js `fetchAll`/`fetchIn`(1,000줄씩 range로 이어 읽기, order 필수). 가짜 Supabase도 1,000줄 상한을 흉내 냄
- 클라우드 환경 **MUYI-CRM**: `pacyhanuwuizcxwoggen.supabase.co` 허용(실제 함수 호출 확인용) + api.supabase.com 토큰

### 장애 감지 (제거·우회 금지)
- `assets/muyi-monitor.js`: `contact` / 첨부 업로드 요청 실패 시 브라우저에서 즉시 `notify-alert` 호출
- 폼 전송 코드를 바꿀 때도 `fetch`로 `/functions/v1/contact`를 호출해야 감시가 동작함
- `.github/workflows/health.yml`: 30분(매시 7·37분) 점검 — 홈페이지·문의함·DB·로그인·문의 접수 함수
  - 실패 시 `notify-alert` + GitHub 실패 메일(Supabase 자체 장애 대비 2차 경로)
  - Supabase Free 자동 일시정지 방지 역할도 겸함 → 삭제·주기 완화 금지

---

## 임시 수정 담당자 안내 (2026-12-04~)
- 인수인계·화면 규칙·안전 수칙·충돌 방지·회수 방법은 **`docs/HANDOFF.md`** 에 정리됨. 작업 전에 반드시 읽을 것.
- 요약: 모든 변경은 PR / 요청한 부분만 수정 / 캘린더 외 메뉴를 고칠 때 캘린더 규칙·칩 불가침 / DB 삭제는 백업 후 SQL 파일로(소유자가 실행) / 마스터 계정·키 공유 금지 / UI 변경은 스크린샷 첨부.

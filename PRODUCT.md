# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **메인(/) — B2B·"엔터프라이즈":** 기업·브랜드·공공기관의 마케팅 담당자. 대행사를 비교하는 중이고, 믿을 만한 실적과 운영 방식을 확인한 뒤 전략 미팅(첫 30분 무료)을 신청한다.
- **/local-business — 소상공인:** 구글·메타·네이버 광고를 보고 들어온 오프라인 매장 사장님(음식점·카페·미용실·병원·필라테스·학원·프랜차이즈 등). 광고비는 나가는데 매출이 그대로라서, 대개 모바일로 짧게 보고 무료 진단을 신청한다.
- **문의함(`/admin`, `admin.html` + `assets/crm-*.js`) — 내부 도구:** 무이 영업·운영 직원(마스터·일반 담당자). 문의 접수, 가망·계약 업체 관리, 체험단 캘린더, 정산, 문자·카카오 발송을 한 화면에서 처리한다. 사이트 방문자용이 아니라 매일 반복해 쓰는 업무 화면이라 빠른 입력과 한눈에 보이는 데이터가 우선이고, 모바일에서도 확인할 수 있어야 한다. 디자인 기준은 MUYI Lab(내부 대시보드)과 `admin.html`의 '디자인 v2' 블록.
- 보조 페이지: `shortform-marketing`(숏폼 제작 의뢰), `expo-event`(박람회), `case-studies`, `brochure`. `public-sector`는 운영하지 않음(noindex, 손대지 않음).

## Product Purpose

MUYI(무이코퍼레이션) 홈페이지는 방문자를 리드로 바꾸는 전환 퍼널이다. 각 페이지의 성공 기준은 하나다: 문의 폼 제출 → Supabase Edge Function `contact` → 문의함(`/admin`). 광고 랜딩으로도 쓰이므로 속도와 전환율이 곧 성과다. 검색·AI 답변 노출(SEO·GEO·AEO)을 넓혀 더 많은 대상에게 닿는 것도 목적이다.

## Positioning

- 마케팅을 노출이 아니라 매출·방문·전환 기준으로 운영한다.
- 팀원 평균 마케팅 경력 10년, 누적 클라이언트 2,800곳 이상.
- SPC(섹타나인 올닷 칼럼 파트너)·CJ프레시웨이·COEX 프로젝트 수행.
- 영상 촬영 브랜드 무이 스튜디오(MUYI studio)가 매장을 직접 촬영하고, 숏폼 → 네이버 플레이스 → 방문까지 연결한다.

## Operating Context

- 문의는 문의함(`admin.html`)에서 담당자 배정·상담 기록·문자/카카오로 이어진다. 폼은 실제로 동작해야 하고, `fetch`로 `/functions/v1/contact`를 호출해야 장애 감시(`assets/muyi-monitor.js`)가 작동한다.
- 전환 측정: 구글 광고 리드 전환, 메타 CAPI, 네이버 검색광고 전환(`muyiNaverConv`), 네이버 애널리틱스, Microsoft Clarity.
- 업종별 가이드·FAQ·JSON-LD는 `scripts/guides-data.js` 등 데이터 파일에서 생성한다.

## Capabilities and Constraints

- 정적 HTML 페이지 + Vercel 배포, 백엔드는 Supabase(`pacyhanuwuizcxwoggen`)만. 메인은 Three.js r128(고정)·GSAP 3.12.2 사용.
- 폼 필수 항목: 이름·연락처·문의 내용. 로딩·성공·실패(재시도 안내) 상태 필수.
- 모바일 360~430px 우선. 광고 랜딩(/local-business)은 경량화·Core Web Vitals 1순위.
- `/assets/*.js?v=N` 캐시 버전 규칙, `muyi-monitor.js` 태그 유지 등은 CLAUDE.md를 따른다.

## Brand Commitments

- 이름: MUYI / 무이 / 무이코퍼레이션. 영상 브랜드: 무이 스튜디오.
- 숫자 표기는 "팀원 평균 마케팅 경력 10년 · 누적 클라이언트 2,800곳+"로 통일. "MUYI는 10년간" 같은 회사 업력 표현 금지(법인 설립 2023-06-26).
- 주소: 서울특별시 금천구 디지털로 178, 퍼블릭 가산 B동 1313호 (08513).
- 브랜드 자산: `assets/brand/`(로고, 문어 캐릭터 4종).

## Evidence on Hand

- 프로젝트 실적: SPC·CJ프레시웨이·COEX 관련 사례(`index.html`, `case-studies.html`).
- 공개 가격은 시작가만: 숏폼 올인원 29.7만 · 브랜드 홍보영상 198만(둘 다 VAT 포함, 2026-12-22~)부터. 광고 영상·행사 스케치는 구성 재정비 중이라 가격·상품으로 쓰지 않음. 나머지는 '상담 후 안내'.
- 없는 것: 지어낸 수치·후기·고객사·성과 지표를 만들지 않는다. 사례 수치는 확인된 것만 쓴다.

## Product Principles

1. 모든 섹션은 다음 행동(CTA → 폼)으로 이어진다.
2. 믿음은 확인 가능한 사실로 만든다: 실제 실적·숫자·가격만.
3. 광고 랜딩은 빠르고 가볍게, 모바일에서 한 손으로 신청할 수 있게.
4. 사람과 AI 모두 읽을 수 있게: 검색·AI 답변에 인용될 구조화된 사실(FAQ·JSON-LD)을 유지한다.
5. B2B와 소상공인은 다른 언어로 말한다: 메인은 전략·신뢰, /local-business는 사장님의 문제와 즉시 진단.

## Accessibility & Inclusion

- 한국어 사용자, 모바일 우선. 터치 영역·대비·폼 라벨 등 기본 접근성 유지. 모션은 `prefers-reduced-motion`을 존중한다.

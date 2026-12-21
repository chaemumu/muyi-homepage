# 매주 월요일 칼럼 자동화 (2026-12-04~)

예약 작업 '매주 월요일 칼럼'(월 09:47 KST, 매번 새 세션)이 이 문서대로 실행한다. 사람이 손으로 돌릴 때도 같은 순서.

## 결과물
1. 홈페이지 칼럼 1편: `/insights/<slug>` (PR → 테스트 통과 시 squash 머지 → Vercel 자동 배포)
2. `weekly/<YYYY-MM-DD>/` (월요일 날짜, KST) — 같은 PR에 커밋. `weekly/`는 `.vercelignore`로 사이트 비공개
   - ~~`brunch.md`~~ — **당분간 만들지 않음**(2026-12-08, 블로그 집중. 브런치 작가 신청 반려). 재개 시: 홈페이지 글을 브런치 톤으로 다듬고 끝에 홈페이지 글 링크
   - `naver-blog.md` — 법인 네이버 블로그(https://blog.naver.com/muyicorp) 연재 **[문오·문아 상담소]** 원고 (2026-12-08~). **같은 주제로 새로 쓴다(홈페이지 칼럼 복붙·문단 재배열 금지)**. 목표는 '사장님이 이해하기 쉽게'
     - 캐릭터: 무이 문어 두 마리. **문아**(여) = 사장님 입장에서 궁금한 걸 묻는 쪽, **문오**(남) = 실무와 데이터로 쉽게 답하는 쪽. 대사는 `**문아**: …` / `**문오**: …` 형식
     - 제목: `[문오·문아 상담소] ` + 검색 키워드가 들어간 제목 (예: `[문오·문아 상담소] 네이버 플레이스 리뷰, 사장님이 먼저 답글 달아야 하는 이유`)
     - 구성: ① 도입 대화 2~3줄(문아의 고민·질문) → ② 본문(소제목 3~4개, 짧은 문단, 쉬운 말, 정보 위주, 체크리스트) — 중간에 짧은 대화 1번(2~3줄, 헷갈리는 부분 되묻기) → ③ 마무리 대화(핵심 한 줄 정리 + 무이 무료 진단 안내 자연스럽게) → 해시태그 10개 내외
     - **GEO·SEO 기준**: 제목·첫 문단에 핵심 키워드, 소제목은 사장님이 검색할 질문형(`## 리뷰 답글, 꼭 달아야 하나요?`), 소제목 바로 아래 첫 문장에 핵심 답(AI 검색이 그대로 인용할 수 있게), 끝에 `한눈에 정리`(3~5줄) + 짧은 FAQ 2~3개
     - **분량**: 1,500~2,500자. 주제와 직접 관련된 내용만 — 곁가지·일반론·회사 자랑 넣지 않기, 알차게
     - 대화는 양념이다: 정보는 본문이 전달하고, 대화가 글의 절반을 넘지 않게. 전문 용어는 처음 나올 때 한 줄로 풀어 쓰기
     - 이미지 자리 `[사진: …]` 표시 (캐릭터 컷은 `[사진: 문오·문아 캐릭터 — 상황 설명]`)
     - 숫자 규칙은 아래 '금지'와 같음(캐릭터 대사도 공개된 값만)
   - `report.md` — 주제 선정 이유, 홈페이지 주소, PR 링크, 테스트 결과, 머지 여부, 블로그 게시 방법(아래 '사람이 할 일')
3. `/mnt/project-files/weekly/<YYYY-MM-DD>/`가 있으면 같은 파일을 거기에도 복사

## 순서
1. `main` 최신으로 `claude/weekly-column-<YYYYMMDD>` 브랜치 생성
2. **주제 고르기**: `scripts/insights/*.md`와 `scripts/landings-data.js`의 `ARTICLES`를 읽고 겹치지 않는 주제 1개. 순환 기준:
   - 소상공인(네이버 플레이스·리뷰·숏폼·지역 광고·창업·업종별: 음식점·카페·미용실·병원·필라테스·학원·프랜차이즈) 2회 : 기업(B2B·퍼포먼스·퍼널·브랜드 필름·행사 영상·공공) 1회
   - 무이 서비스와 연결되는 주제(진단 폼·숏폼 제작·무이 스튜디오 촬영)로 CTA가 자연스러운 것
   - 필요하면 웹 검색으로 최신 동향 확인(네이버 정책 변경 등). 출처 확인 안 되는 내용은 쓰지 않음
3. **원고** `scripts/insights/<slug>.md` — 기존 4편 형식 그대로: 첫 줄 `# 제목`, 둘째 줄 `*부제*`, `---`, 본문(`## 1. …` 소제목, 목록, **굵게**). 2,500~4,000자, 대표 이채원 1인칭 칼럼 톤, 사장님/담당자에게 바로 쓰는 체크리스트 포함
4. `scripts/landings-data.js` `ARTICLES` 끝에 항목 추가 (slug·cat·desc·keywords·date=월요일 날짜·og=`insight-<slug>`·cta·related·brunch:''). 소상공인 글 cta = `/local-business#cta`, 기업 글 = `/`. related는 실제 있는 주소만
   - **`tags` 필수 (업종 분류, 2026-12-21~)**: `landings-data.js` `TOPICS` 키만 — `local`(소상공인 공통) · `restaurant` · `cafe` · `hair-salon` · `clinic` · `pilates` · `academy` · `franchise` · `professional`(변호사·노무사·세무사) · `b2b`(기업). 글이 실제로 도움이 되는 업종만 단다(전 업종 일괄 태그 금지). 소상공인 일반론이면 `local` + 해당 업종들, 기업 글은 `b2b`(+ 상담형이면 `professional`)
   - 태그만 달면 자동 반영: `/insights` 업종 필터 · 각 업종 랜딩(`/local-business/<slug>`) 폼 아래 '최신 칼럼 3개' · `/local-business` 하단(?biz= 업종 따라 바뀜) · 메인(/) 문의 아래(`b2b`). 카드는 그 업종 최신순, 모자라면 같은 쪽(`local`/`b2b`) 최신 글로 채움(다른 쪽 글로는 안 채움)
   - 칼럼 본문은 랜딩에 넣지 않는다(카드 = 제목·부제·링크만, 랜딩 가볍게)
   - 주제 고를 때 카드가 1개뿐인 업종(현재 `professional`·`b2b`, `academy` 2개)을 우선 채운다
5. `node scripts/build-landings.js` → `insights/<slug>.html`·`insights/index.html`·업종 랜딩 + `local-business.html`·`index.html`의 `<!-- insights:start -->` 구간까지 다시 씀(같이 커밋)
6. OG 이미지: `npm pack @fontsource/noto-sans-kr@5.1.1` → 압축 풀기 → `FONT_DIR=<package 폴더> node scripts/og-images.js` (임시 폴더는 저장소 밖에)
7. 주소 연결: `vercel.json` redirects(`/insights/<slug>.html` → `/insights/<slug>`)·rewrites(반대), `sitemap.xml`(기존 insights 항목 형식, lastmod=날짜), `llms.txt` 칼럼 목록에 한 줄
8. `weekly/<날짜>/` 파일 작성 (`naver-blog.md`·`report.md`, brunch.md는 중단 중)
   - **AI 말투 다듬기**(2026-12-08~): `naver-blog.md`를 다 쓴 뒤 `.claude/skills/humanizer-ko/SKILL.md`(Humanizer KO, 파일 모드)를 읽고 그 규칙대로 제자리에서 다듬는다. 단, 이 형식은 유지: `[문오·문아 상담소]` 제목, `**문아**:`/`**문오**:` 대사 표기, 질문형 소제목·첫 문장 핵심 답, `한눈에 정리`·FAQ, `[사진: …]` 자리, 해시태그, 숫자·가격(공개 값 그대로). 새 사실·숫자 추가 금지. 다듬은 뒤 분량(1,500~2,500자) 다시 확인, report.md에 '말투 다듬기 완료 + 주요 수정 3줄 이내' 기록
9. `node tests/run.js landings` → 통과 확인 (실패 시 고쳐서 다시. 3번 넘게 실패하면 머지하지 말고 PR 초안으로 남기고 report.md에 이유)
10. 커밋·푸시 → PR 생성(초안 아님, 본문에 주제·주소·테스트 결과) → GitHub Actions `CRM tests` 통과 확인 → `gh api -X PUT repos/chaemumu/muyi-homepage/pulls/<n>/merge -f merge_method=squash`
11. 머지 후 배포되면 `https://www.muyi.co.kr/insights/<slug>` 200 확인 → report.md에 기록(머지 후 커밋이 필요하면 report는 project-files 쪽만 갱신)

## 금지 (허위 수치 방지)
- 숫자는 공개된 값만: **팀원 평균 마케팅 경력 10년+ · 누적 클라이언트 2,800곳+ · 무이 스튜디오 촬영 300건+**, 공개 시작가(숏폼 20만 · 브랜드 필름 40만 · 광고 60만 · 행사 35만 원부터), `CASES`에 있는 사례 설명(수치 없이)
- 지어낸 고객 사례·전환율·매출 증가율·통계 금지. 외부 통계는 출처(기관·연도)를 본문에 적을 수 있을 때만
- '상위노출 보장'·'100% 효과' 같은 보장 표현 금지, 리뷰 조작 권유 금지
- 칼럼 외 파일(index.html, 폼, 추적 코드, CRM) 수정 금지 — 단 build가 다시 쓰는 `<!-- insights:start -->` 구간 변경은 커밋. 생성 파일(`insights/*.html`·`industry/*.html`)은 직접 고치지 말고 build로만

## 사람이 할 일 (report.md에 적어 줄 것)
- (중단 중) 브런치: `brunch.md` 붙여 넣어 발행 → 브런치 주소를 `landings-data.js` 해당 글 `brunch`에 넣으면 홈페이지 글 끝에 링크가 붙음(다음 주 자동 실행 때 같이 반영 가능 — report에 주소를 알려 주면 됨)
- 네이버 블로그: `naver-blog.md`를 법인 블로그 https://blog.naver.com/muyicorp 에 붙여 넣고 `[사진: …]` 자리에 사진(캐릭터 컷 포함) 넣어 발행

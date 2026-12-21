# 매주 월요일 칼럼 자동화 (2026-12-04~)

예약 작업 '매주 월요일 칼럼'(월 09:47 KST, 매번 새 세션)이 이 문서대로 실행한다. 사람이 손으로 돌릴 때도 같은 순서.

## 결과물
1. 홈페이지 칼럼 1편: `/insights/<slug>` (PR → 테스트 통과 시 squash 머지 → Vercel 자동 배포) — **2026-12-21~ 유일한 결과물. 블로그 원고에 쓰던 시간을 전부 이 글의 품질에 쓴다**
2. `weekly/<YYYY-MM-DD>/` (월요일 날짜, KST) — 같은 PR에 커밋. `weekly/`는 `.vercelignore`로 사이트 비공개
   - ~~`brunch.md`~~ — **당분간 만들지 않음**(2026-12-08, 블로그 집중. 브런치 작가 신청 반려). 재개 시: 홈페이지 글을 브런치 톤으로 다듬고 끝에 홈페이지 글 링크
   - ~~`naver-blog.md`~~ — **당분간 만들지 않음**(2026-12-21, 홈페이지 칼럼 집중). 재개 시: git 기록(이 문서 2026-12-08판)의 [문오·문아 상담소] 형식을 다시 쓸 것
   - `report.md` — 주제 선정 이유, 홈페이지 주소, PR 링크, 테스트 결과, 머지 여부, 품질 점검 결과(아래 3-1)
3. `/mnt/project-files/weekly/<YYYY-MM-DD>/`가 있으면 같은 파일을 거기에도 복사

## 순서
1. `main` 최신으로 `claude/weekly-column-<YYYYMMDD>` 브랜치 생성
2. **주제 고르기**: `scripts/insights/*.md`와 `scripts/landings-data.js`의 `ARTICLES`를 읽고 겹치지 않는 주제 1개. 순환 기준:
   - 소상공인(네이버 플레이스·리뷰·숏폼·지역 광고·창업·업종별: 음식점·카페·미용실·병원·필라테스·학원·프랜차이즈) 2회 : 기업(B2B·퍼포먼스·퍼널·브랜드 필름·행사 영상·공공) 1회
   - 무이 서비스와 연결되는 주제(진단 폼·숏폼 제작·무이 스튜디오 촬영)로 CTA가 자연스러운 것
   - 필요하면 웹 검색으로 최신 동향 확인(네이버 정책 변경 등). 출처 확인 안 되는 내용은 쓰지 않음
3. **원고** `scripts/insights/<slug>.md` — 기존 4편 형식 그대로: 첫 줄 `# 제목`, 둘째 줄 `*부제*`, `---`, 본문(`## 1. …` 소제목, 목록, **굵게**). 2,500~4,000자, 대표 이채원 1인칭 칼럼 톤, 사장님/담당자에게 바로 쓰는 체크리스트 포함
3-1. **품질 기준(2026-12-21~, 홈페이지 칼럼 집중)** — 원고를 다 쓴 뒤 아래를 하나씩 확인하고 고친다
   - **검색 의도**: 제목·첫 문단에 사장님/담당자가 실제로 검색할 핵심 키워드. 소제목 중 2개 이상은 질문형(`## 2. 리뷰 답글, 꼭 달아야 하나요?`)
   - **AI 인용(GEO·AEO)**: 각 소제목 바로 아래 첫 문장에 핵심 답을 한 문장으로(그 문장만 떼어 읽어도 답이 되게). 글 끝에 `## 한눈에 정리`(3~5줄)
   - **근거**: 정책·기능 설명은 웹 검색으로 지금 기준인지 확인(네이버 고객센터·공식 블로그 등). 외부 통계는 기관·연도를 본문에 적을 수 있을 때만, 아니면 빼기
   - **실무성**: 바로 따라 할 체크리스트 1개 이상 + 구체적 예시(문장 예시·화면 위치·순서). 일반론·회사 자랑 문단은 지우기
   - **내부 링크**: 본문 안에 관련 무이 페이지 2개 이상(기존 칼럼·`/local-business#guide-<업종>`·`/shortform-marketing#cost`·`/local-business#studio` 등 실제 있는 주소만) + 마지막 CTA 한 번
   - **AI 말투 다듬기**: `.claude/skills/humanizer-ko/SKILL.md`(파일 모드) 규칙대로 제자리에서 다듬는다. 단 대표 1인칭 칼럼 톤·소제목 형식·숫자·가격은 그대로, 새 사실·숫자 추가 금지
   - 다듬은 뒤 분량(2,500~4,000자) 다시 확인
   - report.md에 '품질 점검 완료' + 확인한 출처 주소 + 주요 수정 3줄 이내
4. `scripts/landings-data.js` `ARTICLES` 끝에 항목 추가 (slug·cat·desc·keywords·date=월요일 날짜·og=`insight-<slug>`·cta·related·brunch:''). 소상공인 글 cta = `/local-business#cta`, 기업 글 = `/`. related는 실제 있는 주소만
5. `node scripts/build-landings.js` → `insights/<slug>.html`·`insights/index.html` 생성
6. OG 이미지: `npm pack @fontsource/noto-sans-kr@5.1.1` → 압축 풀기 → `FONT_DIR=<package 폴더> node scripts/og-images.js` (임시 폴더는 저장소 밖에)
7. 주소 연결: `vercel.json` redirects(`/insights/<slug>.html` → `/insights/<slug>`)·rewrites(반대), `sitemap.xml`(기존 insights 항목 형식, lastmod=날짜), `llms.txt` 칼럼 목록에 한 줄
8. `weekly/<날짜>/report.md` 작성 (brunch.md·naver-blog.md는 중단 중)
9. `node tests/run.js landings` → 통과 확인 (실패 시 고쳐서 다시. 3번 넘게 실패하면 머지하지 말고 PR 초안으로 남기고 report.md에 이유)
10. 커밋·푸시 → PR 생성(초안 아님, 본문에 주제·주소·테스트 결과) → GitHub Actions `CRM tests` 통과 확인 → `gh api -X PUT repos/chaemumu/muyi-homepage/pulls/<n>/merge -f merge_method=squash`
11. 머지 후 배포되면 `https://www.muyi.co.kr/insights/<slug>` 200 확인 → report.md에 기록(머지 후 커밋이 필요하면 report는 project-files 쪽만 갱신)

## 금지 (허위 수치 방지)
- 숫자는 공개된 값만: **팀원 평균 마케팅 경력 10년+ · 누적 클라이언트 2,800곳+ · 무이 스튜디오 촬영 300건+**, 공개 시작가(숏폼 20만 · 브랜드 필름 40만 · 광고 60만 · 행사 35만 원부터), `CASES`에 있는 사례 설명(수치 없이)
- 지어낸 고객 사례·전환율·매출 증가율·통계 금지. 외부 통계는 출처(기관·연도)를 본문에 적을 수 있을 때만
- '상위노출 보장'·'100% 효과' 같은 보장 표현 금지, 리뷰 조작 권유 금지
- 칼럼 외 파일(index.html, 폼, 추적 코드, CRM) 수정 금지. 생성 파일(`insights/*.html`)은 직접 고치지 말고 build로만

## 사람이 할 일 (report.md에 적어 줄 것)
- (중단 중) 브런치: `brunch.md` 붙여 넣어 발행 → 브런치 주소를 `landings-data.js` 해당 글 `brunch`에 넣으면 홈페이지 글 끝에 링크가 붙음(다음 주 자동 실행 때 같이 반영 가능 — report에 주소를 알려 주면 됨)
- (중단 중) 네이버 블로그: 원고를 만들지 않음. 홈페이지 칼럼 주소를 법인 블로그(https://blog.naver.com/muyicorp)에 직접 소개하고 싶으면 사람이 손으로
- 머지가 안 됐으면(테스트 실패·충돌) report.md에 이유와 PR 링크 — 사람이 확인

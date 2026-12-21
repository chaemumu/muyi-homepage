# 매주 월요일 칼럼 자동화 (2026-12-04~)

예약 작업 '매주 월요일 칼럼'(월 09:47 KST, 매번 새 세션)이 이 문서대로 실행한다. 사람이 손으로 돌릴 때도 같은 순서.

## 결과물
1. 홈페이지 칼럼 1편: `/insights/<slug>` (PR → 테스트 통과 시 squash 머지 → Vercel 자동 배포) — **2026-12-21~ 유일한 결과물. 블로그 원고에 쓰던 시간을 전부 이 글의 품질에 쓴다**
2. `weekly/<YYYY-MM-DD>/` (월요일 날짜, KST) — 같은 PR에 커밋. `weekly/`는 `.vercelignore`로 사이트 비공개
   - ~~`brunch.md`~~ — **당분간 만들지 않음**(2026-12-08, 블로그 집중. 브런치 작가 신청 반려). 재개 시: 홈페이지 글을 브런치 톤으로 다듬고 끝에 홈페이지 글 링크
   - ~~`naver-blog.md`~~ — **당분간 만들지 않음**(2026-12-21, 홈페이지 칼럼 집중). 재개 시: git 기록(이 문서 2026-12-08판)의 [문오·문아 상담소] 형식을 참고하되 역할은 3-0(문오=묻는 쪽, 문아=답하는 쪽)으로
   - `report.md` — 주제 선정 이유, 홈페이지 주소, PR 링크, 테스트 결과, 머지 여부, 품질 점검 결과(아래 3-1)
3. `/mnt/project-files/weekly/<YYYY-MM-DD>/`가 있으면 같은 파일을 거기에도 복사

## 순서
1. `main` 최신으로 `claude/weekly-column-<YYYYMMDD>` 브랜치 생성
2. **주제 고르기**: `scripts/insights/*.md`와 `scripts/landings-data.js`의 `ARTICLES`를 읽고 겹치지 않는 주제 1개. 순환 기준:
   - 소상공인(네이버 플레이스·리뷰·숏폼·지역 광고·창업·업종별: 음식점·카페·미용실·병원·필라테스·학원·프랜차이즈) 2회 : 기업(B2B·퍼포먼스·퍼널·브랜드 필름·행사 영상·공공) 1회
   - 무이 서비스와 연결되는 주제(진단 폼·숏폼 제작·무이 스튜디오 촬영)로 CTA가 자연스러운 것
   - 필요하면 웹 검색으로 최신 동향 확인(네이버 정책 변경 등). 출처 확인 안 되는 내용은 쓰지 않음
3. **원고** `scripts/insights/<slug>.md` — 기본 형식: 첫 줄 `# 제목`, 둘째 줄 `*부제*`, `---`, 본문(`## 1. …` 소제목, 목록, **굵게**). 2,500~4,000자(대화 포함), 대표 이채원 1인칭 칼럼 톤 + 문오·문아 대화(3-0), 사장님/담당자에게 바로 쓰는 체크리스트 포함
3-0. **형식: 뉴스레터처럼 읽기 쉽게 + 무이 캐릭터**(2026-12-21~, 참고: 큐레터. 예시 원고 `scripts/insights/naver-place-ranking.md`)
   - **캐릭터 페르소나**: 무이 문어 두 마리. **문오**(남) = 조금 부족하고 늘 묻는 쪽(사장님 입장의 솔직한 질문·착각). **문아**(여) = 똘똘하게 핵심을 짚어 답하는 쪽. 문오가 묻고 문아가 답한다(반대 금지)
   - 대화 문법: 한 줄에 한 대사 `**문오**: …` / `**문아**: …`, 연속된 줄이 한 덩어리 말풍선이 됨. 표정은 `**이름(표정)**:` — 문오: 기본·물음표(궁금)·놀람·울음(곤란·실수)·화남(억울)·아이디어(깨달음)·윙크(마무리) / 문아: 기본·아이디어(핵심 짚기). 같은 표정만 반복하지 말고 상황에 맞게. 카드 그림 `pose`도 같은 이름(문아는 `문아`·`문아 아이디어`)
   - **자주 등장**: 도입(본문 첫 줄) 대화 2줄 + 소제목마다 대화 1덩어리(2줄 안팎). 대화는 다음 문단과 같은 말을 되풀이하지 말고 '헷갈리는 지점 되묻기 → 한 줄 답·다음으로 넘기기'로. 대화 합계가 본문의 1/4을 넘지 않게. 대사도 숫자 규칙 그대로
   - **그림**: 글마다 그림 1장 이상. ① 요약·체크리스트 카드: `scripts/insights/<slug>.cards.json`에 적고 `FONT_DIR=… node scripts/insight-cards.js <slug>` → `assets/insights/<slug>/<name>.jpg` ② 저장소에 있는 실제 사진(`assets/case-images` 등, 글 주제와 맞을 때만). 원고에 `![그림 설명](/assets/…)` + 다음 줄 `*캡션*`. 카드 글자는 본문에도 같은 내용이 글자로 있어야 함(검색엔진은 그림 속 글자를 못 읽음). 지어낸 화면·가짜 캡처 금지
   - 문단은 2~3문장으로 짧게, 소제목은 `## 1. …`(화면에 번호 배지로 나옴)
   - 끝에 `::: 한눈에 정리` … `:::` 상자(목록 3~5줄). 본문 중간 상담 배너는 빌드가 3번째 소제목 앞에 자동으로 넣음(직접 쓰지 않기)
3-1. **품질 기준(2026-12-21~, 홈페이지 칼럼 집중)** — 원고를 다 쓴 뒤 아래를 하나씩 확인하고 고친다
   - **검색 의도**: 제목·첫 문단에 사장님/담당자가 실제로 검색할 핵심 키워드. 소제목 중 2개 이상은 질문형(`## 2. 리뷰 답글, 꼭 달아야 하나요?`)
   - **AI 인용(GEO·AEO)**: 각 소제목 바로 아래 첫 문장에 핵심 답을 한 문장으로(그 문장만 떼어 읽어도 답이 되게). 글 끝에 `::: 한눈에 정리` 상자(3~5줄, 3-0)
   - **근거**: 정책·기능 설명은 웹 검색으로 지금 기준인지 확인(네이버 고객센터·공식 블로그 등). 외부 통계는 기관·연도를 본문에 적을 수 있을 때만, 아니면 빼기
   - **실무성**: 바로 따라 할 체크리스트 1개 이상 + 구체적 예시(문장 예시·화면 위치·순서). 일반론·회사 자랑 문단은 지우기
   - **내부 링크**: 본문 안에 관련 무이 페이지 2개 이상(기존 칼럼·`/local-business#guide-<업종>`·`/shortform-marketing#cost`·`/local-business#studio` 등 실제 있는 주소만) + 마지막 CTA 한 번
   - **AI 말투 다듬기**: `.claude/skills/humanizer-ko/SKILL.md`(파일 모드) 규칙대로 제자리에서 다듬는다. 단 대표 1인칭 칼럼 톤·문오·문아 대사 표기·소제목 형식·숫자·가격은 그대로, 새 사실·숫자 추가 금지
   - 다듬은 뒤 분량(2,500~4,000자) 다시 확인
   - report.md에 '품질 점검 완료' + 확인한 출처 주소 + 주요 수정 3줄 이내
4. `scripts/landings-data.js` `ARTICLES` 끝에 항목 추가 (slug·cat·desc·keywords·date=월요일 날짜·og=`insight-<slug>`·cta·related·brunch:''). 소상공인 글 cta = `/local-business#cta`, 기업 글 = `/`. related는 실제 있는 주소만
   - **`tags` 필수 (업종 분류, 2026-12-21~)**: `landings-data.js` `TOPICS` 키만 — `local`(소상공인 공통) · `restaurant` · `cafe` · `hair-salon` · `clinic` · `pilates` · `academy` · `franchise` · `professional`(변호사·노무사·세무사) · `b2b`(기업). 글이 실제로 도움이 되는 업종만 단다(전 업종 일괄 태그 금지). 소상공인 일반론이면 `local` + 해당 업종들, 기업 글은 `b2b`(+ 상담형이면 `professional`)
   - 태그만 달면 자동 반영: `/insights` 업종 필터 · 각 업종 랜딩(`/local-business/<slug>`) 폼 아래 '최신 칼럼 3개' · `/local-business` 하단(?biz= 업종 따라 바뀜) · 메인(/) 문의 아래(`b2b`). 카드는 그 업종 최신순, 모자라면 같은 쪽(`local`/`b2b`) 최신 글로 채움(다른 쪽 글로는 안 채움)
   - 칼럼 본문은 랜딩에 넣지 않는다(카드 = 제목·부제·링크만, 랜딩 가볍게)
   - 주제 고를 때 카드가 1개뿐인 업종(현재 `professional`·`b2b`, `academy` 2개)을 우선 채운다
5. `node scripts/build-landings.js` → `insights/<slug>.html`·`insights/index.html`·업종 랜딩 + `local-business.html`·`index.html`의 `<!-- insights:start -->` 구간까지 다시 씀(같이 커밋)
6. OG 이미지: `npm pack @fontsource/noto-sans-kr@5.1.1` → 압축 풀기 → `FONT_DIR=<package 폴더> node scripts/og-images.js` (임시 폴더는 저장소 밖에)
6-1. 카드 그림(3-0)도 같은 FONT_DIR로 `node scripts/insight-cards.js <slug>` → `node scripts/build-landings.js` 다시
7. 주소 연결: `vercel.json` redirects(`/insights/<slug>.html` → `/insights/<slug>`)·rewrites(반대), `sitemap.xml`(기존 insights 항목 형식, lastmod=날짜), `llms.txt` 칼럼 목록에 한 줄
8. `weekly/<날짜>/report.md` 작성 (brunch.md·naver-blog.md는 중단 중)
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
- (중단 중) 네이버 블로그: 원고를 만들지 않음. 홈페이지 칼럼 주소를 법인 블로그(https://blog.naver.com/muyicorp)에 직접 소개하고 싶으면 사람이 손으로
- 머지가 안 됐으면(테스트 실패·충돌) report.md에 이유와 PR 링크 — 사람이 확인

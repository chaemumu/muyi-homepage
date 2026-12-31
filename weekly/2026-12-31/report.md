# 주 2회 칼럼 2026-12-31 (목, B2B 예외 회차)

- 주제: 2027 수출바우처 신청 전, 화장품 브랜드가 먼저 정리할 마케팅 자료 5가지
- 선정 이유: 문서 2번 후보 1. 중기부 1차 모집이 2026-12-30~2027-01-15라 지금 내야 함. 기존 글은 소상공인 5편·기업 2편으로 기업 쪽이 모자람
- 홈페이지: https://www.muyi.co.kr/insights/k-beauty-export-voucher-2027
- 테스트: `node tests/run.js landings` 통과(결과는 PR)
- 머지: GitHub Actions 'CRM tests' 통과 후 squash 머지(최종 결과는 프로젝트 파일의 report.md)

## 품질 점검 완료
- 질문형 소제목 6개, 소제목마다 첫 문장에 답, 한도 표·문구 표·카드, 한눈에 정리, 내부 링크 3개, 줄표 없음
- 확인한 출처
  - 모집 기간·대상·신청처: https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128582
  - 한도·보조율·2차 4월: http://www.mtnews.net/news/articleView.html?idxno=26951
  - 제외 대상(단순 유통·무역상사)·중복 제한: https://docshunt.ai/guides/export-voucher (민간 정리 자료. 본문에 그렇게 표시)
  - 산업통상부 모집 1/8 마감: https://eiec.kdi.re.kr/policy/materialView.do?num=291754&topic=L
  - 등록 수행기관만 사용·소급 정산 불가: 수출바우처사업 관리지침(exportvoucher.com). 2027년 개정 여부는 확인 못 함
  - 화장품 광고 금지 표현: https://kcia.or.kr/ad/about/law.php
  - 11월 화장품 수출: https://sateconomy.co.kr/news/view/1065607268857327
- **확인 못 한 것**: 공고문 원문 PDF(중기부 제2026-700호)는 이 환경에서 글자를 읽을 수 없었음. 한도·보조율은 보도와 정리 자료가 서로 일치하는 값만 썼고, 본문에 원문 확인 안내를 넣음
- 화장품 사례나 수행기관 자격이 있는 것처럼 쓴 문장 없음

## 지난 글 점검에서 고친 것
- `b2b-marketing-funnel`: 본문 내부 링크 0개 → 2개, 질문형 소제목 2개, 한눈에 정리 추가. 제목·주소·발행일 그대로
- 다음 점검 차례: `local-business-first-step`(질문형 소제목·한눈에 정리 없음), `pre-opening-marketing-checklist`(내부 링크 0개)
- `/insights`와 최근 글 응답 200 확인. 지난 회차 PR 234 머지됨

## 사람이 할 일
- 없음

# 문의 유입 UTM 링크 목록 (2026-12-31)

광고·프로필·글에 거는 **홈페이지 주소 뒤에 꼬리표(UTM)를 붙이면**, 문의가 들어올 때 CRM '유입 경로'에 사람이 읽는 채널 이름으로 찍힙니다.
꼬리표가 없어도 네이버 광고 클릭값·거쳐 온 사이트로 일부는 자동 인식하지만, 꼬리표가 있어야 정확합니다.

## 기본 주소 (문의 폼이 있는 페이지)
| 어떤 폼으로 받나 | 기본 주소 |
|---|---|
| 소상공인 무료 진단 신청 | `https://www.muyi.co.kr/local-business` (업종은 `?biz=beauty` 등을 같이 붙임) |
| 메인 페이지 하단 문의하기 | `https://www.muyi.co.kr/` |
| 스튜디오 촬영 상담 | `https://www.muyi.co.kr/studio` |
| 공공기관 제안 요청 | `https://www.muyi.co.kr/public-sector` |

## 채널별 꼬리표 (기본 주소 뒤에 `?`로 붙이고, 이미 `?biz=…`가 있으면 `&`로 이어 붙임)
| 채널 | 꼬리표 | CRM에 보이는 이름 | 어디에 거나 |
|---|---|---|---|
| 네이버 검색광고(파워링크) | `utm_source=naver&utm_medium=cpc&utm_campaign=캠페인이름` | 네이버 검색광고 | 광고 소재의 연결 URL |
| 네이버 플레이스 | `utm_source=naver&utm_medium=place` | 네이버 플레이스 | 플레이스의 홈페이지·소식·예약 링크 칸 |
| 네이버 블로그 | `utm_source=naver_blog&utm_medium=blog&utm_campaign=글이름` | 네이버 블로그 | 블로그 글 하단·프로필의 홈페이지 링크 |
| 메타(페이스북·인스타) 광고 | `utm_source=meta&utm_medium=paid&utm_campaign=캠페인이름&utm_content=소재이름` | 메타 광고 | 광고 관리자의 웹사이트 URL |
| 인스타그램 프로필 링크 | `utm_source=instagram&utm_medium=profile` | 인스타그램 | 프로필 '링크' 칸 |
| 카카오 채널 | `utm_source=kakao&utm_medium=channel` | 카카오 | 카카오 채널 홈 버튼·소개 링크 |
| 구글 광고 | `utm_source=google&utm_medium=cpc&utm_campaign=캠페인이름` | 구글 광고 | 광고 최종 URL (클릭 번호 gclid는 자동) |
| 유튜브 | `utm_source=youtube&utm_medium=video` | 유튜브 | 영상 설명란 |
| 문자 발송 | `utm_source=sms&utm_medium=message&utm_campaign=발송이름` | 문자 발송 | 문자 속 링크 |
| 이메일·뉴스레터 | `utm_source=email&utm_medium=newsletter` | 이메일 | 메일 속 링크 |

예) 네이버 파워링크 → 소상공인 페이지:
`https://www.muyi.co.kr/local-business?utm_source=naver&utm_medium=cpc&utm_campaign=미용실_파워링크`

## 지키는 규칙
- 영문 소문자, 띄어쓰기 대신 `_`. 같은 채널은 항상 같은 값으로 씁니다 (`naver`와 `Naver`를 섞지 않기).
- 캠페인·소재 이름은 CRM '자세히'에 그대로 보이니, 알아보기 쉬운 이름으로.
- 개인정보(이름·전화번호)는 꼬리표에 넣지 않습니다.
- 네이버 광고는 클릭값(n_media 등)이 자동으로 붙는 설정이 따로 있습니다 — 광고 관리 화면의 해당 메뉴 이름은 **확인 필요**.
- 꼬리표가 없는 문의는 거쳐 온 사이트(네이버 검색·블로그·인스타 등)로 채널을 추정하고, 그것도 없으면 '(미확인)'으로 둡니다.

## 코드 위치
채널 이름 변환 = `admin.html` `utmChannel`·`traceChannel`·`origin`. 값 수집 = `assets/muyi-attr.js`, 저장 = Edge Function `contact`(`meta.utm`·`meta.trace`).

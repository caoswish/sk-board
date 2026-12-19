# 신입구성원과정 문의게시판

Next.js App Router, TypeScript, Tailwind CSS, Supabase 기반 차수별 게시판이다. 7월 원본 경로를 활용하며 운영 환경은 분리한다.

## 가상 자료로 살펴보기

Node 24와 npm 11 기준으로 이 저장소 폴더에서 실행한다.

```powershell
npm.cmd ci
npm.cmd run preview
```

[로컬 홈](http://localhost:3000)에서 로컬 미리보기를 열고 교육생, 다른 교육생, 승인 대기, 운영 관리자, 최고관리자, 로그인 화면을 선택한다. 메모리 DB이며 재시작 시 초기화된다. 시험 가입에는 가상으로 시작하는 이름과 example.invalid 도메인만 사용한다. 실제 비밀번호·메일·인증 기능은 미리보기에서 시험하지 않는다.

## 확인 방법

- `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`로 앱을 점검한다.
- `npm.cmd test`로 별도 메모리 DB에 supabase/migrations를 적용하고 권한과 합성 자료 조회를 확인한다.
- Chrome이 설치된 환경에서 미리보기를 켜고 `node scripts/screens.mjs`로 화면, `node scripts/flow.mjs`로 모바일 등록·수정·첨부·역할을 확인한다. 시험 가입이 추가되므로 가상 자료 전용으로 실행한다.
- `node scripts/smoke.mjs`는 준비 상태의 독립된 Supabase에 연결하도록 빌드한 뒤 사용한다. 임시 로컬 포트를 열어 비로그인 차단을 확인하고 닫는다.

## 실제 연결

.env.example에는 이름만 기록한다. 신규 전용 프로젝트에만 migrations의 SQL을 버전 순서로 한 번 적용한다. 기존 운영과 별도로 공개용 연결키를 NEXT_PUBLIC_SUPABASE_ANON_KEY에, 프로젝트 주소를 NEXT_PUBLIC_SUPABASE_URL에, 대상 차수를 COURSE_ID에, 검증한 홈페이지 주소를 SITE_URL에 설정한다. 관리자 비밀키를 넣지 않는다. 인증 콜백은 /auth/callback을 사용한다. 운영은 실제 승인된 안내문과 이메일 발송 환경이 갖춰질 때까지 가입과 작성을 닫는다.

feature/2027-01-course에 대한 Vercel 자동 배포는 꺼 두었다. 기존 프로젝트와 구분한 신규 업무용 팀·프로젝트에서만 명시적으로 배포한다. Git에 실제 명단이나 환경 파일을 저장하지 않는다.

# MY LIFE 2027 — 단일 HTML 버전

HTML + CSS + JavaScript를 `index.html` 한 파일에 통합했습니다. 이미지는 `img/` 폴더에 분리했습니다.

## 폴더 구조
- `index.html` : 화면, 스타일, 기능 JavaScript가 모두 포함된 메인 파일
- `img/` : 로고와 파비콘 등 이미지
- `supabase/schema.sql` : Supabase 테이블 및 보안 정책
- `.nojekyll` : GitHub Pages 정적 파일 배포 보조 파일

## 1) Supabase 연결
1. Supabase에서 프로젝트를 만듭니다.
2. Project Settings > API에서 Project URL과 Publishable key(또는 anon public key)를 확인합니다.
3. `index.html` 하단 JavaScript의 다음 부분을 수정합니다.

```js
const SUPABASE_URL = 'YOUR_SUPABASE_PROJECT_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY';
```

`service_role` 키는 절대 입력하지 마세요. 브라우저에 노출되는 키는 공개용 키여야 하며, RLS 정책이 필수입니다.

## 2) 데이터베이스 만들기
Supabase > SQL Editor > New query에서 `supabase/schema.sql` 전체를 붙여넣고 실행합니다.

## 3) Google 로그인 설정
1. Google Cloud Console에서 OAuth Client ID(웹 애플리케이션)를 만듭니다.
2. Supabase > Authentication > Providers > Google에서 Google 로그인을 켜고 Client ID와 Client Secret을 입력합니다.
3. Supabase Authentication > URL Configuration의 Site URL과 Redirect URLs에 다음 주소를 등록합니다.
   - 로컬 테스트: `http://localhost:8000`
   - GitHub Pages: `https://GITHUB사용자명.github.io/my-life-2027/`
4. Supabase 화면에 표시되는 OAuth callback URL을 Google Cloud의 Authorized redirect URI에 등록합니다.
5. Google Cloud의 Authorized JavaScript origins에 로컬 및 GitHub Pages 주소를 등록합니다.

## 4) 로컬에서 확인
Node.js 설치 없이 VS Code의 Live Server 확장 또는 Python이 설치된 PC에서 다음 명령으로 실행할 수 있습니다.

```bash
python -m http.server 8000
```

브라우저에서 `http://localhost:8000`을 엽니다. `index.html`을 파일 더블클릭(file://)으로 열면 OAuth 리디렉션이나 모듈/외부 연결이 제한될 수 있어 로컬 서버 사용을 권장합니다.

## 5) GitHub Pages 공개
1. GitHub에서 `my-life-2027` 이름의 Public 저장소를 만듭니다.
2. ZIP 압축을 풀고 `index.html`, `img`, `supabase`, `.nojekyll`, `README.md`를 저장소 최상위(root)에 올립니다.
3. 저장소 Settings > Pages > Build and deployment에서 Deploy from a branch를 선택합니다.
4. Branch `main`, folder `/ (root)`를 선택하고 Save합니다.
5. 배포 주소 `https://GITHUB사용자명.github.io/my-life-2027/`로 접속합니다.

## 보안 및 기능 범위
- 사용자별 데이터 격리를 위해 모든 테이블에 RLS가 적용됩니다.
- 이 버전은 Dashboard, 가족 통합 Calendar, To-do & Planner, Career Growth, Finance의 기본 등록/조회/완료/삭제 기능을 제공합니다.
- 이 버전에는 월간 캘린더가 포함됩니다. 주간/연간 보기, 반복 일정, 사진 갤러리, D-Day 전용 관리, 편집 기능, 예산 분석, 이력서/자기소개서 생성은 다음 개발 범위입니다.
- 가족 통합 캘린더는 현재 한 로그인 계정 안에서 가족 구성원별로 일정을 분류합니다. 가족 구성원 각각의 별도 로그인/공유 권한은 구현되어 있지 않습니다.
- 금전관리 합계는 등록된 전체 기간의 누계이며, 대시보드 표기 역시 전체 누계입니다. 월별 예산/통계는 후속 개발 대상입니다.
- 이 프로젝트는 정적 프런트엔드이므로 Supabase가 인증과 데이터 저장을 담당합니다. 공개 저장소에는 비밀 키를 올리지 마세요.

# MY LIFE 2027

HTML, CSS, JavaScript를 `index.html` 하나에 넣은 개인 라이프 플래너입니다. 이미지는 `img/` 폴더에 분리했습니다.

## 포함 기능
- Google 로그인 / 로그아웃 (Supabase Auth)
- Dashboard: 프로젝트·할 일·이번 달 수입/지출·예정 일정 요약
- Calendar: 개인/가족 일정 등록, 월간 보기, 구성원 구분
- To-do & Planner: 프로젝트와 할 일 등록, 완료 체크, 삭제
- Career Growth: 자격증·교육·학력·경력·직무 역량 기록
- Finance: 수입·지출 수동 입력 및 합계
- 반응형 레이아웃

## Supabase 연결 정보
`index.html`에 아래 프로젝트 정보가 반영되어 있습니다.
- Project URL: `https://hmnbpbnmoiwxwkioknlc.supabase.co`
- Browser key: 제공받은 `sb_publishable_...` 키

Publishable key는 브라우저에 노출되는 용도의 키입니다. Secret key 또는 service_role 키를 HTML에 넣지 마세요. 데이터 보호는 RLS 정책으로 적용합니다.

## 설치 순서
1. Supabase 대시보드에서 해당 프로젝트를 엽니다.
2. **SQL Editor → New query**를 선택합니다.
3. `supabase/schema.sql` 전체를 붙여넣고 Run을 누릅니다.
4. Supabase **Authentication → Providers → Google**에서 Google provider를 활성화하고 Google OAuth Client ID/Secret을 등록합니다.
5. Supabase **Authentication → URL Configuration**의 Site URL에 GitHub Pages 주소를 등록합니다. 예: `https://YOUR_GITHUB_NAME.github.io/my-life-2027/`
6. Redirect URLs에도 같은 GitHub Pages 주소와 필요한 callback URL을 등록합니다. Google Cloud Console의 OAuth 승인된 리디렉션 URI에는 Supabase가 안내하는 callback URL을 등록합니다.
7. GitHub 저장소에 ZIP 안의 파일과 폴더를 업로드하고 Pages를 `main` / `/(root)`로 설정합니다.

## 주의
- Google OAuth를 설정하기 전에는 Google 로그인 버튼이 실제 로그인을 완료하지 못합니다.
- SQL 실행 후에도 로그인/데이터 저장을 직접 테스트해야 합니다.
- 가족 구성원별 표시는 한 계정 내 분류 기능이며, 가족 구성원별 별도 로그인/공유 권한은 포함하지 않습니다.
- 현재 데이터 수정 기능, 반복 일정, 사진 갤러리, D-Day 전용 관리, 이력서/자기소개서 생성, 월별 예산 분석은 포함하지 않습니다.
- Supabase publishable key는 공개 가능하지만 RLS를 비활성화하거나 무제한 정책을 만들지 마세요.

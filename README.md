# My Franklin 2027

나를 위한 프랭클린식 웹 다이어리입니다.
오늘 · 캘린더(연/월/주) · 할 일(A/B/C) · 2027 플랜 · D-Day · 가계부 · 갤러리 · 게시판 · 커리어(이력서/자기소개서) · 설정

- 빌드 과정이 없어요. 파일을 GitHub에 올리기만 하면 바로 작동해요.
- 데이터는 Supabase에 저장되고, 로그인한 본인만 볼 수 있어요.

---

## 1단계 · Supabase에 표 만들기 (3분)

1. https://supabase.com/dashboard 에서 내 프로젝트를 열어요.
2. 왼쪽 메뉴에서 **SQL Editor**를 열고 **New query**를 눌러요.
3. 이 폴더의 `supabase/schema.sql` 내용을 **전부 복사해서 붙여넣고 Run**을 눌러요.
   - "Success. No rows returned"가 나오면 완료예요.
   - 여러 번 실행해도 안전해요.

## 2단계 · 내 계정 하나만 만들기 (2분)

회원가입 화면은 없어요. 계정은 관리 화면에서 딱 하나만 만들어요.

1. **Authentication → Users → Add user → Create new user**
2. 내 이메일과 비밀번호를 넣고 **Auto Confirm User**에 체크한 뒤 만들어요.
3. **Authentication → Sign In / Providers**(또는 Settings)에서
   **Allow new users to sign up**을 **끄고** 저장해요.
   → 다른 사람은 절대 가입할 수 없어요.

## 3단계 · GitHub에 올리기 (5분)

1. GitHub에서 **New repository**를 만들어요. (예: `my-franklin`, **Public**)
2. 새 리포지토리 화면에서 **uploading an existing file**을 누르고
   이 폴더 **안의 내용 전체**(`index.html`, `css`, `js`, `supabase`, `README.md`)를 끌어다 놓은 뒤 **Commit changes**를 눌러요.
   - `index.html`이 리포지토리 맨 바깥(루트)에 있어야 해요.
3. **Settings → Pages**에서
   - Source: **Deploy from a branch**
   - Branch: **main**, 폴더 **/(root)** → **Save**
   - gh-pages 브랜치를 쓰고 싶다면, `gh-pages` 브랜치를 만들어 같은 파일을 올리고 Branch에서 `gh-pages`를 고르면 돼요.
4. 1~2분 뒤 `https://내아이디.github.io/my-franklin/` 주소가 생겨요.
5. 2단계에서 만든 이메일·비밀번호로 로그인하면 끝! 한 번 로그인하면 그 기기에서는 계속 유지돼요.

> 휴대폰에서는 사이트를 연 뒤 공유 → **홈 화면에 추가**를 하면 앱처럼 쓸 수 있어요.

---

## 안전한가요?

- `js/config.js`의 키는 **공개용(publishable) 키**라서 코드가 공개돼도 괜찮아요.
- 모든 표에 RLS(행 수준 보안)를 걸어 **로그인한 본인 데이터만** 읽고 쓸 수 있어요.
- 사진은 **비공개 저장소**에 저장되고, 볼 때마다 1시간짜리 임시 주소로 열려요.
- 절대로 `service_role`(secret) 키는 코드에 넣지 마세요.

## 사용 팁

| 메뉴 | 팁 |
|---|---|
| 오늘 | 사명서, 오늘 할 일, D-Day, 플랜 진행률, 이번 달 가계를 한눈에 |
| 캘린더 | 연간·월간·주간 전환, 오른쪽 위 가족 이름을 눌러 보이기/숨기기 |
| 할 일 | A=꼭, B=해야, C=하면 좋은 일. 못 끝낸 일은 "다음 날로 이월" |
| 2027 플랜 | 세부 단계를 체크하면 진행률이 자동으로 올라가요. 완료하면 "커리어에 기록" |
| 가계부 | "자기계발"로 표시된 지출은 투자 금액으로 따로 모여요. 예산은 설정에서 |
| 게시판 | 게시판을 마음대로 추가하고 목록형/카드형/갤러리형을 골라요 |
| 커리어 | 이력을 쌓아 두면 이력서가 자동으로 만들어져요. 자기소개서는 지원처별로 복사해 쓰세요 |
| 설정 | 데이터 백업(JSON)을 한 달에 한 번 받아 두는 걸 추천해요 |

## 파일 구조

```
index.html          시작 화면
css/style.css       디자인 (화이트 · 블랙 · 옐로)
js/config.js        Supabase 주소와 공개 키
js/app.js           로그인 · 메뉴 · 화면 전환
js/pages/*.js       메뉴별 화면
supabase/schema.sql DB 설정 (1단계에서 한 번 실행)
```

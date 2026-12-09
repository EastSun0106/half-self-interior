# 우리집 견적서 (반셀프 인테리어)

공정마다 업체 견적을 비교·선택하고, 표준 공정표와 총액을 한눈에 보는 웹앱이에요. 공유코드 하나로 가족과 함께 써요.

- 스택: Vite + React 19 + TypeScript, Tailwind v4 + shadcn/ui, React Router, TanStack Query, Supabase(Free)
- 명세: `docs/반셀프_인테리어_견적서_구현명세_v3.md`

## 로컬 실행

```bash
npm ci
cp .env.example .env.local   # Project URL과 anon(publishable) 키를 넣어요
npm run dev
```

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 (`/__ui`에 컴포넌트 스토리 페이지, 개발 모드 전용) |
| `npm run build` | 타입 검사 + 프로덕션 빌드(`dist/`) |
| `npm run lint` / `npm run test` | ESLint / Vitest |
| `npm run check:supabase` | `.env.local`로 Supabase 연결·RLS 기본 점검 |

## Supabase 설정 (최초 1회)

1. supabase.com에서 Free 프로젝트를 만들어요(가능하면 서울 리전).
2. SQL Editor에 `supabase/migrations/0001_init.sql` 전체를 붙여 실행해요.
3. 대시보드 API 메뉴의 **Project URL**과 **anon(publishable) 키**를 `.env.local`에 넣어요.
4. `migrations_future/0002_auth_extension.sql`은 2단계(로그인)용이라 적용하지 않아요.

## 배포

SPA라서 모든 경로를 `index.html`로 돌려보내야 해요. 저장소에 이미 설정이 있어요: Vercel은 `vercel.json`, Cloudflare Workers는 `wrangler.jsonc`(`_redirects`의 SPA 규칙은 Workers에서 무한 루프 오류가 나서 쓰지 않아요).

### Vercel (Hobby, 무료 · 비상업·개인 용도)

1. vercel.com → **Add New → Project** → GitHub 저장소 `half-self-interior` 가져오기
2. Framework: **Vite** (Build `npm run build`, Output `dist` 자동 인식)
3. **Environment Variables**에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 2개 등록
4. **Deploy** → 발급된 URL 접속

### Cloudflare Workers (무료 · 상업적 이용 가능)

저장소의 `wrangler.jsonc`가 `dist`를 정적 파일로 올리고, 없는 경로는 `index.html`로 돌려줘요(SPA).

1. dash.cloudflare.com → Workers & Pages → **Create application → Import a repository(Git)** → 저장소 선택
2. Build command `npm run build`, Deploy command `npx wrangler deploy`, Production branch `main`
3. **Build variables**에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `NODE_VERSION=22` 등록(Vite는 빌드 때 값을 넣으므로 런타임 변수가 아니라 빌드 변수여야 해요)
4. 배포 → `https://half-self-interior.<계정>.workers.dev`

### 배포 후 확인

- `/start`에서 새 견적서 만들기 → 공유코드 발급 → 메인 진입
- 공정 상세 주소에서 새로고침해도 화면이 열리는지(SPA 라우팅)
- 다른 기기에서 공유 링크(`/join/코드`)로 들어가 같은 견적서가 보이는지

## 보안 메모

- 프론트엔드에는 **anon(publishable) 키만** 둬요. 권한은 RLS와 `x-share-code` 헤더로 판정해요. `service_role`/secret 키는 어디에도 두지 않아요.
- `.env.local`은 커밋하지 않아요(`.gitignore`). `.env.example`만 커밋해요.

# Лендінг і авторизація

## Маркетинговий сайт і юридичні сторінки

- Лендінг, блог, `sitemap.xml`, `robots.txt`, `indexnow.txt` більше не живуть у цьому репозиторії: це окремий сайт на Payload (репозиторій critnest-site), розгорнутий на `https://cms.critnest.com`. Трекер тримає домен `www.critnest.com` і проксує на маркетинговий сайт такі шляхи: точні `/`, `/uk`, `/sitemap.xml`, `/robots.txt`, `/indexnow.txt` та префікси `/blog`, `/uk/blog`, `/site-static`, `/site-assets` (список і чисті хелпери — `lib/marketing/zone.ts`, юніт-тести поруч).
- Механіка — на самому початку `proxy()` (`proxy.ts`): `NextResponse.rewrite(MARKETING_ORIGIN + path + search)` із копією заголовків запиту + `x-critnest-zone: <MARKETING_ZONE_SECRET>`; одразу `return`, без `updateSession` і nonce. Маркетинговий сайт приймає лише запити з правильним секретом. Якщо хоч однієї зі змінних `MARKETING_ORIGIN`/`MARKETING_ZONE_SECRET` немає (dev) — шляхи йдуть звичайним потоком (404 для видалених сторінок). Змінні описані в `.env.example`.
- Редирект локалі `/` → `/uk` робить сам маркетинговий сайт (307); у трекері `landingRedirectTarget` видалено. `config.matcher` додатково перелічує `/sitemap.xml`, `/robots.txt`, `/indexnow.txt`, `/site-static/:path*`, `/site-assets/:path*`, бо перший вираз пропускає ці розширення.
- Виняток, якого не стосується rewrite: `/` або `/uk` з `?code=` / `?token_hash=` (Supabase повертає на Site URL, якщо `redirectTo` не в allow-list) перенаправляється на `/auth/callback` у `proxy()` до rewrite. Для юридичних шляхів той самий виняток лишився в `lib/supabase/middleware.ts`.
- Юридичні сторінки лишаються тут без змін: `/privacy`, `/terms`, `/cookies` і `/uk/...` (`LEGAL_PATH`, `STATIC_PUBLIC_PATHS` = лише вони), статичні, без Supabase round trip. Їхня оболонка — `components/landing/` (`chrome.tsx` — шапка/футер, `LandingBackdrop`, `PointerParallax`, `SessionSwitch`, `landing.css`/`landing-motion.css`, `legal/`), тексти шапки й футера — namespace `landing` (`nav`, `footer`) у `messages/{en,uk}/landing.json`; `landing.css` також підключає `AuthCard`. `LANDING_PATH` лишився як адреса «додому» для брендового посилання (веде на маркетинговий сайт). Фон — `public/bg`.
- «Гість / учасник» у шапці — `SessionSwitch` + `useHasSessionCookie` (наявність cookie `sb-…-auth-token`), без supabase-js у бандлі.
- `experimental.inlineCss` у `next.config.ts` — CSS у HTML, без блокуючих запитів (діє на всі сторінки).
- Індексація: `SITE_INDEXING` лишився лише для `noindex` у метаданих застосунку (`root-document.tsx`); sitemap і robots віддає маркетинговий сайт.

## Авторизація

- Способи: Google OAuth і email + пароль (Supabase Auth, підтвердження пошти обов'язкове).
- Тексти екранів — `messages/{uk,en}/auth.json`. Екрани (`components/auth/AuthScreens.tsx`): `/sign-in`, `/sign-up` (→ «Перевірте пошту» + повторний лист), `/forgot-password`, `/reset-password`; налаштування `/settings/password` (Google-користувач може додати пароль). Supabase-виклики — лише в `lib/hooks/auth/useEmailAuth.ts`; схеми — `lib/schemas/auth.ts`; тексти помилок за кодами Supabase — `AUTH_ERRORS` у `lib/constants/auth.ts`.
- `/auth/callback` приймає всі посилання: OAuth `code`, листи (`code` для PKCE або `token_hash` + `type`). `next` — лише внутрішні шляхи (`safeNextPath`: без керівних символів, з перевіркою origin; `next` зберігається через proxy/sign-in/sign-up). Запрошення — `/join/[code]` (сторінка підтвердження; код без `0O1I`, uppercase + `findUnique`); recovery → `/reset-password`, помилки recovery → `/forgot-password?error=…`. Тут же `ensureDbUser` створює рядок `users` (ім'я з `user_metadata.full_name`).
- PKCE: посилання з листа треба відкрити в тому ж браузері (інакше `flow_state_not_found` з поясненням).
- Налаштування Supabase (вручну): власний SMTP (вбудований шле лише учасникам команди проєкту), Redirect URLs `https://<домен>/**` і `http://localhost:3000/**`.

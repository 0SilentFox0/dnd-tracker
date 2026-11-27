# UX-аудит хвиля 6 — план (8.9, 2.16, 8.10)

Гілка `fix/ux-audit-w6` (від `main` 7079e0ad5, w5 влито). Specs: `specs/2026-11-28-notification-bell-design.md`, `...-text-slide-design.md`, `...-acquaintance-dm-note-design.md`. Рішення власника 2026-11-28: дзвоник = події з усіх кампаній + живі сесії, без запрошень; «Що нового» вливається в дзвоник; текстовий слайд = заголовок + простий текст (MarkdownLite), без фону; нотатка ДМ — обидва види, видно в картці.

## Групи (паралельно, кожна у своєму worktree від `fix/ux-audit-w6`)

| Група | Worktree / гілка | Обсяг |
|---|---|---|
| G1 | `../dnd-tracker-ux6-g1` / `fix/ux-audit-w6-g1` | 8.9 дзвоник: user-scope API + store, хуки, єдина Pusher-підписка, `NotificationBell`, `WhatsNewDialog`, заміна в `HeaderActions` |
| G2 | `../dnd-tracker-ux6-g2` / `fix/ux-audit-w6-g2` | 2.16 текстовий слайд: тип/схема/константа, сервер (deck-store, show-command, AI), `TextSlideView`, редактор, `SlideThumb` |
| G3 | `../dnd-tracker-ux6-g3` / `fix/ux-audit-w6-g3` | 8.10 нотатка ДМ: schema+міграція, Zod, service, `viewOne`, типи, форма, картка, i18n |

Записи «Що нового» (`lib/onboarding/whats-new.ts` + `whatsNew.<id>` uk/en) для всіх трьох додає оркестратор після мерджу (уникаємо конфліктів): `2026-11-28-notification-bell` (all), `2026-11-28-text-slide` (dm), `2026-11-28-acquaintance-dm-note` (dm). Статті довідки — оновити наявні про шапку/показ/знайомства, якщо такі є.

## Спільні правила для імплементерів
- Тести пишуть, **не запускають**; `tsc`/повний набір не запускають. Можна `pnpm exec eslint --fix <файли>` лише якщо в worktree є node_modules (інакше пропустити).
- Шкала UI: кнопки h-8/10/12, радіуси токенами, без `text-[Npx]`; ratchet `ui-scale` лише зменшується. Поза боєм — `HudButton`/`HudIconButton` (Radix `Tooltip` потребує `TooltipProvider`).
- Шари: компонент не імпортує `@/lib/api/*`/`fetch`; хуки з бареля домену; ключі запитів — фабрики `keys.ts`. Без барелів бою.
- i18n: тексти в `messages/{uk,en}/<ns>.json`, без кирилиці в коді/коментарях; коментарі мінімальні, англійською.
- Тести на `happy-dom` (`// @vitest-environment happy-dom`), у файлах з кількома render — `afterEach(cleanup)`; мок `@/lib/hooks/common` спредить `importOriginal`.
- Коміт у своїй гілці в кінці (`feat(...)`/`fix(...)`), з рядком `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Після мерджу (оркестратор)
1. Мердж G1–G3 у `fix/ux-audit-w6`, записи «Що нового», `prisma generate`.
2. Гейти: `tsc` (`NODE_OPTIONS=--max-old-space-size=10240`), `pnpm test:run` (лог у файл), `pnpm cycles`, `pnpm ratchet:ui-scale`, `pnpm lint:dirs --changed main`.
3. Opus-рев'ю → фікси (Sonnet) → повторні гейти.
4. Живий прогін на :3100 (дзвоник ДМ/гравця, текстовий слайд синхронно, нотатка ДМ не в мережевій відповіді гравця); тестові «ТЕСТ ux6» видалити.
5. Мердж у `main` лише з «так»; міграція 8.10 — на прод з деплоєм.

# S5 — server, routes, data hooks (audit 2026-11-28, main 8e5a03984)

Базова лінія: `2026-11-18-reaudit-slices/S8-layering-hooks.md` (шари/хуки/тонкі маршрути). Окремого S5-server-звіту раніше не було, тому для server-частини бази немає.
Скоуп без battles/world/map. Евристики (довжина функцій) грубі, позначено нижче.

## 1. Оцінки

| Вимір | Було | Тепер | Чому |
|---|---|---|---|
| Якість коду | 9 (S8 тонкі маршрути) / — | 8.5 | 0 `as any`, лише 17 `as unknown as`, 9 eslint-disable/ts-ignore на 1141 файл; 0 inline `queryKey: [`; 0 циклів (`pnpm cycles`: 0 SCC). Мінус: 17 файлів >400 рядків, `ai-handlers.ts` 492 |
| Декомпозиція | 9 (route) / 8.5 (хуки) | 8.5 | Route.ts тонкі (макс. 137 рядків, 204 файли), `lib/api` — тонкі обгортки над `client.ts`. Але 11 handler-файлів у `app/api` напряму ходять у prisma, і 5 server-файлів 500–690 рядків (`*/action-service.ts`, `proposals.ts`) |
| Дублювання / reuse | 8 | 8 | Фабрика контенту покриває 42 route; `useCrudMutation` у 43 хуках. Лишаються ручні CRUD (decks, quests, acquaintances) і сімейство `*Hook` з однаковою формою (import-хуки). Дрібні дублі в `hooks/common` (media-query) |
| Core↔systems | 9.5 | 9.5 | `@/systems/*` імпортів у скоупі: 0; назви систем (wfrp/homm/d6pool/dnd5e) у скоупі: лише `lib/server/systems/registry.ts` (2 згадки, генерований корінь); `ratchets/system-imports-exempt.json` порожній, `system-literals-exempt.json` — 3 записи, жоден не в скоупі |

## 2. Знахідки

### Important
- **I1. Prisma у handler-файлах `app/api` (шар route→service порушений на 11 файлах).** `route-no-prisma` ratchet перевіряє лише `route.ts` (відмічено ще в S8), тому логіка просто переїхала в сусідні файли:
  `app/api/campaigns/[id]/ai/ai-handlers.ts:97,182`, `.../decks/deck-handlers.ts:46`, `.../characters/draft/create-draft.ts:63,96` (навіть `$transaction`), `.../characters/draft/portraits/read-portraits.ts`, `.../characters/[characterId]/draft/update-draft.ts`, `.../characters/draft/draft-ai-guard.ts`, `.../show/puzzle/puzzle-handler.ts`, `.../scenario/[pageId]/{summary/summary-handler,versions/versions-handlers,sections/[sectionId]/section-handler}.ts`, `app/api/pusher/auth/channel-access.ts:28,50,72`.
  Фікс: перенести запити в `lib/server/<domain>/` (в characters/draft, show, scenario вже є сервіси), розширити ratchet `route-no-prisma` на `app/api/**` крім `__tests__`; починати з `create-draft.ts` (транзакція) і `channel-access.ts`. Зусилля M.
- **I2. Великі server-файли з кількома відповідальностями.**
  `lib/server/campaigns/action-service.ts` 688 (settings + members + delete + save-as-template + операції), `assistant/proposals.ts` 662, `battle-maps/library-service.ts` 636, `characters/operations/patch.ts` 618, `scenario/action-service.ts` 592, `compendium-import/feature-resolution.ts` 570, `content/operation-service.ts` 568, `show/action-service.ts` 523. Три `action-service.ts` у campaigns/scenario/show мають однакову роль (діспетчер `run*Operation` + state + fingerprint) і однакову форму — паралельні реалізації одного патерну.
  Фікс: розбити `campaigns/action-service.ts` за підтемами (members, settings, template), винести спільний каркас «діспетчер операцій» (actor/assertCan/parseInput/fingerprint) у `lib/server/operations/` або перевикористати `content/operation-service.ts`. Зусилля M–L.
- **I3. `ai-handlers.ts` (492 рядки) — 9 хендлерів в одному файлі** з inline Zod-схемами, prisma-запитами (`:97`, `:182`) та відповідною бізнес-логікою. Фікс: схеми → `lib/schemas/ai`, запити → `lib/server/assistant/`, хендлери по підтеках (proposals/threads/settings). Зусилля S–M.

### Minor
- **M1. God-хуки >250 рядків:** `lib/hooks/compendium-import/useCompendiumImport.ts` 313, `content-import/useContentImport.ts` 280, `scenario/useScenarioDraft.ts` 260, `scenario/useScenarioGraph.ts` 249, `show/useDeckEditor.ts` 224, `characters/usePlayerDraftGenerate.ts` 298, `campaigns/useInfoReferenceFilters.ts` 293, `ai/useAiChat.ts` 292. Ціль «хуки ≤300» формально виконана (поза battles/setup/useBattleMapEditor.ts 350 — це battle-скоуп), але 313 > 300 у `useCompendiumImport` — регрес відносно S8 (де макс. був 300). Фікс: розділити стан/мутації/похідні в 2–3 хуки (див. правило grouped objects).
- **M2. `keys.ts` відсутній у доменах** `lib/hooks/{account,audio,auth,battle,systems,theme}` (у S8 було 5; додався `account`). `account` має запити → потрібен `keys.ts`. Фікс S.
- **M3. Паралельні `useCompendiumImport` ↔ `useContentImport`** (313/280 рядків, обидва — wizard завантаження/план/apply), та пара `lib/server/compendium-import/` ↔ `lib/server/content/import/`. Перевірити спільний каркас (state machine upload→plan→apply) і винести в `lib/hooks/common/useImportFlow`. Зусилля M. (Схожість засновано на однаковому розмірі/назві, повного порівняння коду не робив.)
- **M4. `lib/hooks/common` — дрібна фрагментація:** `useMediaQuery` (22) / `useIsMobile` (14) / `useCoarsePointer` (3) / `media-query.ts` (34) / `useViewport`; `useDebouncedValue` (15) vs `useDebouncedCommit` (39); `usePlayerView` vs `usePlayerViewKey`. Ймовірно допустимо (різні семантики), але варто перевірити, що `useIsMobile`/`useCoarsePointer` будуються на `media-query.ts`.
- **M5. `lib/api/map-catalog.ts:8,83`** використовує сирий `fetch` (статичні asset-и, не `/api`) — виняток обґрунтований, але це єдиний файл у `lib/api` поза `client.ts`; задокументувати або перенести в `lib/hooks`-незалежний `lib/assets/`.
- **M6. `lib/utils/api/api-auth.ts` імпортує `@/lib/db`** — єдине порушення «lib/utils без прямого DB» у скоупі; назва `utils/api` це серверний код. Фікс: перенести в `lib/server/auth/` (ratchet `utils-no-server-imports` цього не ловить, бо db ≠ server).
- **M7. Ручні CRUD поза фабрикою:** `decks` (`deck-handlers.ts` 289), `quests`, `acquaintances` (`lib/api/acquaintances.ts`), `maps`, `sounds` — відповідає CLAUDE.md (CRUD поза `ContentKind` залишається ручним), але `deck-handlers.ts` містить prisma (I1). 24 route.ts використовують `parseBody` напряму — це норма.
- **M8. eslint-disable у хуках:** `useCharacterEditor.ts` (2), `useReferenceSelection.ts`, `useSeenOnOpen.ts`, `useCountUp.ts` — по одному; перевірити, чи це exhaustive-deps (ймовірно) і чи можна прибрати через стабільні ref.

### Позитивне (що тримається)
- Інлайнових `queryKey: [` 0; `@/lib/api` у components/app 0 (підтверджує S8); `fetch(` у `lib/api` лише `client.ts` і `map-catalog.ts`.
- 204 `route.ts` у скоупі, найбільший 137 рядків (`maps/[mapId]/route.ts`), далі 133, 111, 111 — тонкі; лише `health/route.ts` має prisma.
- `lib/server/content` (3509 доданих рядків) — фабрика з resources лише на 8 файлах + `module-dispatch.ts`/`module-operations.ts` для модульних операцій, система не названа.

## 3. Top 5 фіксів

1. **I1 + ratchet:** винести prisma з 11 handler-файлів `app/api` у `lib/server/<domain>`, розширити `route-no-prisma` на всі файли `app/api` (M).
2. **I3:** розрізати `ai-handlers.ts` на handlers по підтеках + схеми/запити в lib (S–M).
3. **I2:** розбити `campaigns/action-service.ts` (688) і виокремити спільний каркас операцій з трьох `action-service.ts` (M–L).
4. **M1/M3:** розбити `useCompendiumImport` (313) і звести спільний import-flow з `useContentImport` (M).
5. **M2 + M6:** `keys.ts` для `hooks/account`; перенести `utils/api/api-auth.ts` у `lib/server` (S).

## 4. Вимірювання

- Файлів у скоупі (без тестів, без battles/world/map): 1141; 204 `route.ts`.
- Файли >500 рядків: 8 (campaigns/action-service 688, assistant/proposals 662, battle-maps/library-service 636, characters/operations/patch 618, scenario/action-service 592, compendium-import/feature-resolution 570, content/operation-service 568, show/action-service 523). >400: 17. >300: 38.
- Функції >120 рядків (грубий скрипт: від оголошення до першого `}` у колонці 0; хендлери-стрілки `ai-handlers.ts` дали хибні 200–400, тому не враховую): реально великі — `useCompendiumImport` (~281), `useContentImport` (~235), `useScenarioDraft` (~232), `useScenarioGraph` (~216), `useDeckEditor` (~186), `usePaletteState` (~176), `useCharacterForm` (~175), `content/resources/spells.ts:effectOwners` (~164, ймовірно завищено). Всього кандидатів 26, з них хибних ≥8.
- Приріст з 3fdfcfeed: app/api +4200/−60 (109 файлів), lib/server +21076/−779 (285), lib/api +542 (20), lib/hooks +15611 (329), lib/utils/api +433 (13), lib/server/content +3509 (33). Найбільше в lib/server: battles 4561, content 3509, world 3083, admin 2048, ops 1885, soundboard 1127.
- `as any`: 0; `as unknown as`: 17; `@ts-ignore|@ts-expect-error|eslint-disable`: 9.
- Server-файлів з prisma за доменом (без battles): characters 38, assistant 27, content 20, world 16, campaigns 12, admin 11, templates 8, scenario 8, ops 7.
- Prisma у `app/api` поза route.ts: 11 файлів; у route.ts: 1 (`health`).
- `useMutation(` у lib/hooks: 74; `useCrudMutation`: 43 файли; `invalidateQueries`: 84 входження.
- Хуків-файлів 575 у 36 доменах; без `keys.ts`: account, audio, auth, battle, systems, theme.
- `pnpm cycles`: 0 SCC.
- Не перевірено: ESLint-правила, глибоке порівняння дублікатів (лише по назвах/розмірах), покриття тестами.

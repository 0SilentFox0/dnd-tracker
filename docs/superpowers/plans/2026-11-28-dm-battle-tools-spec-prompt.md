# Промпт для нової сесії: редизайн інструментів ДМ у бою + текстура вогню — spec

Модель сесії: Opus (дизайн/spec); розмова з власником українською. Головну теку не чіпати, якщо там інша гілка: worktree `../dnd-tracker-dmtools`, гілка `feat/dm-battle-tools` від локального `main` (після мерджу `fix/battle-turn-highlight`, або від неї, якщо ще не змерджена); `pnpm install --frozen-lockfile`.

## Запит власника (2026-11-28, дослівно за змістом)
1. «Редизайн тулзів ДМ під час бою — там дуже поганий UI/UX.»
2. «В тулзах ДМ є опція редагування мапи — небезпека — позначається оранжевою клітинкою з іконкою вогню; треба зробити, щоб у гравців ці ж клітинки відображалися з текстурами вогню — щоб був реально ефект горіння.»

## Що вже відомо (розвідка попередньої сесії)
- Інструменти мапи ДМ: `components/battle/map/panels/MapTerrainToolbar.tsx` — один ряд з 11 однакових `HudToggleChip` (wall, barrier, hazard, difficult, erase, erase-zone + 5 edge-пензлів), поля небезпеки (назва, кубики, тип шкоди) і раундів бар'єру зʼявляються в тому ж ряду. Слот інструментів — `MapToolsSlotContext` у `components/battle/scene/layout/{Desktop,Mobile}BattleLayout.tsx`; панель швидких дій ДМ — `components/battle/dm/DmQuickActionsPanel.tsx` (400 рядків), `DmPanel.tsx`, `DmParticipantRow.tsx`. Пензлі: `lib/hooks/battle/terrain-brush.ts`, `useActiveToolChip`.
- Небезпека зараз (однаково для ДМ і гравців): `components/battle/map/grid/GridStatic.tsx` — заливка градієнтом `HAZARD_GRADIENT_ID`, контур, шар `battle-map-ember` (мерехтіння) і одна `<use href=#FLAME_ID>` на клітинку (`battle-map-flame`); кольори `grid-style.ts` (`GRID_COLORS.hazard*`). Дані клітинки: `lib/utils/battle/grid/{terrain,hazard}.ts` — `kind: 'hazard'`, `label`, `dice`, `damageType`, `untilRound`.
- Є готові FX-рушії для перевикористання: Canvas 2D анімації дій (`components/fx`, памʼять project-battle-fx), аури статусів `components/fx/auras/AuraCanvas` (є горіння), погода `components/battle/map/weather/use-weather-canvas.ts` (canvas-шар на всю мапу), тайли `components/battle/map/tiles/TileCanvas.tsx`, арт `components/battle/map/art/*`.
- Відкриті питання для власника (по одному, з рекомендацією): текстура лише для `damageType: fire` чи власний вигляд для кожного типу (кислота, холод, блискавка, отрута, некротика)? Чи має ДМ бачити ту саму текстуру (плюс контур редагування)? Обмеження продуктивності на телефоні (FPS, reduced-motion). Що саме «поганий UX» у тулзах — попросити 2–3 найбільші болі або скрін і подивитися наживо (localhost, `pnpm build:local` з `NODE_OPTIONS=--max-old-space-size=6144`, `next start` з `RATE_LIMIT_ALLOW_MEMORY=1`, живий прогін через Sonnet-субагента).

## Кроки
1. Прочитай `CLAUDE.md`, `docs/STATUS.md`, `docs/architecture/battle.md` (сцена бою Ч6, інструменти), `docs/architecture/map-modes.md`, `docs/architecture/ui-layers.md` (DS, HUD-кіт: `HudToolbar`, `HudToggleChip`, `HudButton`).
2. Reuse-пошук і список у spec (що перевикористовуємо, чому щось нове).
3. `superpowers:brainstorming` → spec `docs/superpowers/specs/2026-11-28-dm-battle-tools-design.md`, коміт у гілці. План — окремою свіжою сесією (дай промпт).
4. Контекст ~150k — зупинись, онови памʼять і дай промпт на продовження.

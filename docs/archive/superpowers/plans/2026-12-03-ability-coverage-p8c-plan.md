# План: Частина 8c — світло

Spec: `docs/archive/superpowers/specs/2026-12-03-ability-coverage-p8c-light.md`. Гілка `feat/ability-coverage-p8c`, worktree `../dnd-tracker-light` (node_modules — симлінк на основну папку).

Правила для виконавців: лише точкові тести (`pnpm test:run <files>` / `pnpm test:related <files>`), повний набір не запускати; `pnpm exec eslint --fix <touched files>`; без `git stash/reset/checkout/clean`; коміт після кожної задачі. Коментарі мінімальні, англійською. Тексти — ключі i18n в обох `messages/{uk,en}/*.json`. Зразок нового ефекту від початку до кінця — `movementMode` з 8b (`git log --oneline main -- lib/utils/abilities/registry/effects/movement-mode.ts`).

## Задача 1 — модель світла (чисті утиліти)

- `types/battle-grid.ts`: `TerrainCell.light?: LightLevel; lightTier?: number`; `BattleMapConfig.ambientLight?: LightLevel`. `LightLevel = 'bright' | 'dim' | 'darkness'` — константа `LIGHT_LEVELS` у `lib/constants/` (поруч із `battle-weather`).
- `lib/schemas/battles.ts`: ті самі поля в terrain-схемі та map-схемі.
- `lib/utils/battle/grid/terrain.ts`: `terrainId` враховує `light`/`lightTier` (інакше дельта губить зміну).
- `lib/utils/spells/model/schema.ts`: `zoneSchema` + `light: z.enum(LIGHT_LEVELS).optional()`; зона з лише `light` валідна.
- `lib/utils/battle/spell/zone-hazard.ts`: малювання пише `light` і `lightTier` (рівень касту); клітинки з протилежним світлом (`bright` ↔ `darkness`) і більшим `lightTier` пропускаються.
- Новий `lib/utils/battle/vision/light.ts`:
  - `lightAt(map, participants, cellKey): { level: LightLevel; magical: boolean }` — магічна темрява клітинки → `{darkness, magical}`; інакше max(світло зони, випромінювачі `emitLight` учасників на мапі з радіусами bright/dim, `ambientLight ?? 'bright'`).
  - Випромінювачі читаються через `collectModifiers` (ефект з'явиться в задачі 2 — тут сигнатура приймає вже зібрані `{ cells, bright, dim }[]` або функцію; не імпортувати `lib/server`).
- Тести `lib/utils/battle/vision/__tests__/light.test.ts`: ambient, зона, випромінювач, магічна темрява сильніша за випромінювач, Daylight L3 над Darkness L2 світлий, Light L0 над Darkness темний; дельта terrain несе `light`.

## Задача 2 — ефекти/умови здібностей + редактори

- `emitLight { bright: feet (0–120), dim: feet (0–120) }` — статичний ефект (схема `lib/utils/abilities/schema/effects.ts`, реєстр `registry/effects/index.ts` + summary, новий файл `registry/effects/emit-light.ts`).
- `sense` enum + `'seeInvisible'`.
- Прапор `revealed` (не дає вигоди від `invisible`) — там, де визначені `advantageForAttackers` тощо (`flags.ts`, `flag-base.ts`).
- Умова `inLight { who, level }` — схема `schema/conditions.ts`, реєстр `registry/conditions.ts` (обидва `case 'onTerrain'` — зразок; оцінка через `lightAt`).
- Редактори: `components/abilities/editor/ConditionEditor.tsx`, редактор ефектів (там, де `movementMode`), поле `light` у редакторі зони заклинання (`lib/utils/spells/editor/zone-fields.ts` + UI, де рендеряться поля зони 8a).
- i18n summary/label ключі `uk`/`en`. Тести схем + summary + редактор-хелперів.

## Задача 3 — рушій

- `lib/utils/battle/vision/light.ts`: `sightBlocked(map, participants, viewer, subject)` — `obscured` клітинки субʼєкта, або `lightAt` = darkness і в глядача немає чуття в радіусі (магічна → blindsight/truesight; немагічна → ще й darkvision). Сюди ж переносимо логіку `senses()` з bonus-math, щоб не дублювати.
- `lib/utils/battle/attack/bonus-math.ts`: `attackerBlind`/`targetBlind` через `sightBlocked`; `seeInvisible` рахується лише для скасування `invisible`; `revealed` на цілі/атакувальнику скасовує `invisible`-мітки.
- `lib/utils/battle/conditions/frightened.ts`: `seesFrightSource` через `sightBlocked`.
- `lib/utils/abilities/engine/core/collect-modifiers.ts:~422` — `invisible` не діє при `revealed` (перевірити, чи потрібно, щоб не задвоїти з bonus-math).
- `isObscured` лишається для чистого terrain або видаляється, якщо викликів не лишилось.
- Тести (`bonus-math`, `frightened`, `inLight`): усі кейси «Бачення» зі spec.

## Задача 4 — навколишнє світло на мапі (ДМ) + відображення

- Мутація `map-light` за зразком `map-weather` (route `app/api/campaigns/[id]/battles/[battleId]/map-weather/route.ts`, `lib/server/battles/mutations/map-weather/`, дельта, `lib/api`, хук, асистент-дії якщо `map-weather` там є).
- Пікер у `components/battle/map/panels/BattleMapPanel.tsx` поруч з `MapWeatherPicker`.
- Рендер: клітинки з ефективним `darkness`/`dim` — затемнення (стримано, без нових фонів; за зразком відображення `obscured`). Обчислення — один мемоізований виклик `lightAt` на клітинки в межах видимого.
- Запис у `lib/onboarding/whats-new.ts` + `whatsNew.<id>` в обох локалях.
- Тести мутації/дельти + хелпера рендеру.

## Задача 5 — дані й метрика

- `scripts/srd/overrides/spells.ts`: Darkness → `light: 'darkness'` (без `obscured`); Daylight → зона 60 фт `light: 'bright'`, 1 год; Light, Continual Flame, Dancing Lights → `emitLight` (grantAbility/spellEffects з тривалістю; ціль — як у тексті, на предметі → носій); Produce Flame → `emitLight` на кастері; See Invisibility → `sense seeInvisible`; Shining Smite → `revealed` + `emitLight 5` + `advantageForAttackers`; Starry Wisp → `revealed` + `emitLight 10` до кінця наступного ходу; Faerie Fire → + `revealed`.
- Grim `data/templates/grim-d100/spells.json` Scale Mirage → + `emitLight`; «Engaged → Blinded» — лише якщо виражається наявними ефектами.
- `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` — чесні вердикти; `pnpm content:coverage`; приріст у `docs/STATUS.md`.
- Переклад нових uk-записів (`data/templates/*/i18n/uk.json`, якщо додались рядки).
- Шаблони НЕ публікувати.

## Завершення (контролер)

Ратчети → повний `pnpm test:run` один раз → tsc → `pnpm cycles` → `pnpm lint:dirs --changed main` → одне Opus-рев'ю → один фікс-прохід → `/simplify` → `docs/architecture/{abilities,battle}.md`, `docs/STATUS.md`, епік-план. Merge — лише після «так» власника.

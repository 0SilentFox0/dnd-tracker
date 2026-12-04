# Покриття здібностей — Частина 8c: світло

Дата: 2026-12-03. Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md`, розділ «Частина 8c — Світло». Попередні: 8a (зони), 8b (переміщення) — у локальному main.

## Мета

Закрити ключі `LIGHT_LEVELS` (Continual Flame, Dancing Lights, Daylight, Light), `LIGHT_VISION` (Produce Flame, See Invisibility, Shining Smite, Starry Wisp) і Grim `AURA_LIGHT_BLIND` (Scale Mirage) — 9 рядків. Darkness уже FULL через `terrain: ['obscured']`; переводимо її на нову модель.

## Що вже є (перевикористання)

- `TerrainCell.obscured` + `isObscured` (`lib/utils/battle/grid/terrain.ts`) → `attackerBlind`/`targetBlind` у `rollModeReasonsOf` (`lib/utils/battle/attack/bonus-math.ts`), `seesFrightSource` (`conditions/frightened.ts`).
- Прапор `sense { sense: darkvision|blindsight|tremorsense|truesight, range }` (`lib/utils/abilities/schema/effects.ts`); `senses()` у bonus-math рахує лише blindsight/truesight, darkvision ніде не читається.
- Зона заклинання (`zoneSchema` у `lib/utils/spells/model/schema.ts`, малювання `lib/utils/battle/spell/zone-hazard.ts`) пише поля в `TerrainCell`; дельти terrain уже йдуть через `diffTerrain` (треба додати нові поля в `terrainId`).
- Умова `onTerrain` у `lib/utils/abilities/schema/conditions.ts` — зразок для нової умови.
- Погода мапи `BattleMapConfig.weather` + `MapWeatherPicker` — зразок для навколишнього освітлення.
- `grantAbility` (Ч1) для тимчасових пасивок; `advantageForAttackers` уже є (Faerie Fire).

## Рішення

1. **Рівень світла клітинки.** `TerrainCell.light?: 'bright' | 'dim' | 'darkness'` і `lightTier?: number` (рівень заклинання-джерела). Зона отримує `light?: 'bright' | 'dim' | 'darkness'` (окремо від `terrain`). Магічна темрява = `light: 'darkness'`.
2. **Навколишнє світло мапи.** `BattleMapConfig.ambientLight?: 'bright' | 'dim' | 'darkness'` (типово `bright`), ДМ обирає в панелі мапи поруч із погодою. Навколишня темрява — немагічна.
3. **Джерело світла на учасникові.** Новий ефект здібності `emitLight { bright: feet, dim: feet }` (пасивний, через `grantAbility`/`spellEffects` з тривалістю). Освітлює клітинки в радіусі від учасника (bright, далі dim). Не пробиває магічну темряву.
4. **Ефективне світло** — одна чиста функція `lightAt(map, participants, cell)`: магічна темрява клітинки → `darkness`; інакше максимум із (світло зони клітинки, світло випромінювачів, `ambientLight`).
5. **Перекриття світла й темряви.** При малюванні зона `bright` не перезаписує клітинки `darkness` з більшим `lightTier`, і навпаки (Daylight L3 розвіює Darkness L2 у перетині, Light L0 — ні). Правило рівня — як у SRD 2024 Daylight.
6. **Бачення.** `isObscured` стає viewer-aware: клітинка закриває видимість, якщо `obscured`, або ефективне світло `darkness` і глядач не має в радіусі: для магічної темряви — blindsight/truesight; для немагічної — ще й darkvision. `dim` у бою нічого не змінює (лише Perception, поза рушієм). Усі виклики `isObscured` переходять на нову функцію.
7. **Бачити невидимих.** Нове значення `sense: 'seeInvisible'` — скасовує перевагу/перешкоду від `invisible` (як truesight), але не пробиває темряву (See Invisibility).
8. **Підсвічена ціль.** Новий прапор `revealed` (тимчасовий): ціль не отримує вигоди від `invisible` (Faerie Fire, Shining Smite, Starry Wisp). Разом з `emitLight` на цілі.
9. **Умова `inLight { who, level: bright|dim|darkness }`** — ефективне світло клітинки суб'єкта (для чутливості до світла, Grim-аур).
10. **Scale Mirage (Grim):** `emitLight` на кастері + наявний механізм ауроподібного ефекту для «Engaged → Blinded», якщо він виражається; інакше лишається PARTIAL з чесним verdict.
11. **Туман війни/vision-радіус від світла — поза обсягом** (хвіст у STATUS).

## Дані

SRD overrides (`scripts/srd/overrides/spells.ts`): Darkness → `light: 'darkness'`; Daylight → зона `light: 'bright'` (60 фт, 1 год); Light / Continual Flame / Dancing Lights → `emitLight` на цілі/кастері; Produce Flame → `emitLight` на кастері (+ наявний `grantCast` для кидка, якщо виражається); See Invisibility → `sense seeInvisible`; Shining Smite / Starry Wisp → `revealed` + `emitLight` на цілі (+ `advantageForAttackers` для Shining Smite); Faerie Fire → додати `revealed`. Grim — `data/templates/grim-d100/spells.json`. Verdicts у `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, потім `pnpm content:coverage`. Нові uk-записи перекласти. Шаблони не публікувати.

## Тест-кейси

- Атакувальник у магічній темряві без blindsight → перешкода; з darkvision 60 — все одно перешкода; у немагічній навколишній темряві з darkvision 60 у радіусі — без перешкоди.
- Ціль у темряві без чуття → та сама мітка, що сьогодні дає `obscured` для цілі (семантику `attackerBlind`/`targetBlind` не змінюємо, лише джерело «закритості»).
- `emitLight` на союзникові освітлює клітинки навколо при `ambientLight: darkness` → атака без перешкоди; у магічній темряві — не допомагає.
- Daylight (L3) поверх Darkness (L2) → перетин світлий; Light (L0) поверх Darkness → темрява лишається.
- `seeInvisible` скасовує перевагу невидимого атакувальника, але не перешкоду в темряві.
- `revealed` на невидимій цілі → невидимість не дає переваги/перешкоди.
- `inLight` повертає правильний рівень для учасника в зоні, біля випромінювача, при ambient.
- Дельта terrain несе `light`/`lightTier`; зміна `ambientLight` доходить до клієнта.
- Схеми: `zone.light`, `emitLight`, `sense: seeInvisible`, `revealed`, `inLight` проходять валідацію конструктора; i18n-ключі для нових полів у `uk`/`en`.

## Поза обсягом

Туман війни з урахуванням світла, світло на об'єктах (WORLD_OBJECTS) — Continual Flame/Light на предметі моделюємо як світло на носієві; Perception-перешкода від dim.

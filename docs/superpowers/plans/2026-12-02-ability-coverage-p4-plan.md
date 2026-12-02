# Покриття здібностей Ч4 — умови й фільтри в заклинаннях. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. **Агенти тести НЕ запускають і `tsc` НЕ запускають** (рішення власника): пишуть тести, дозволено лише `pnpm exec eslint --fix <змінені файли>` (і там, де сказано, `pnpm srd:build`, `pnpm template validate srd-5.2`, `pnpm content:coverage`). Один повний `pnpm test:run` + tsc + cycles + lint наприкінці робить контролер (Task 12). Рев'ю після кожної задачі немає — одне фінальне Opus-рев'ю. Задачі видаються **пачками по 2** (одна диспетчеризація Sonnet-імплементера, задачі послідовно): П1 = T1+T2, П2 = T3+T4, П3 = T5+T6, П4 = T7+T8, П5 = T9+T10, П6 = T11; T12 — контролер.

**Goal:** закрити Ч4 епіку: нові умови `targetSize`/`targetHasTag`/`saveResult`/`onTerrain` у контейнері `when` (касти й зонні тригери), розширений `SpellTargetFilter` (розмір, стан, виключення типів, лінія зору) з серверною перевіркою, `resolution.save.immunityAfterSave`/`saveModeIf`, прапорці `*ForAttackers.vsCreatureTypes` і `disadvantage.consumeOn`; дані SRD/Grim для рядків із «Закриває».

**Architecture:** форма ефектів не змінюється — лише `ConditionSchema` + контекст умов (`rules`, `map`, `save`). Один хелпер розміру (`participantSize`) і один матчер фільтра (`matchesTargetFilter`) обслуговують сервер, автоприціл і UI. Результат сейву цілі живе в `Outcome.save` касту; гілки `when` з `saveResult` не гейтяться сейвом. Зонні тригери (`fireTrigger`) самі розгортають `when` з тим самим контекстом. Розмір WFRP — через нову опційну точку системи `magic.targetSize` (ядро систему не називає).

**Tech Stack:** TypeScript strict, Zod 4, Vitest, next-intl.

**Spec:** `docs/superpowers/specs/2026-12-02-ability-coverage-p4-filters.md` (авторитетна; рішення власника 7b — `when`, без `if` на ефекті). Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Глобальні обмеження», «Що перевикористовуємо», «Фокус рев'ю»). Формат — `docs/archive/superpowers/2026-12-01-ability-coverage-p7b-plan.md`.

## Відповіді на відкриті питання (перевірено в коді)

1. **Дії монстрів ідуть тим самим шляхом.** `scripts/srd/convert/monster-actions.ts` перетворює кожну дію на `SpellRow` (група `Monster Actions`, `targeting` + `resolution: save`), юніт отримує її як грант заклинання → `cast-targets.ts` → `resolveSpellTargets` → `resolvePicked`/`resolveTemplate` → `matchesTargetFilter`, ефекти — `cast/effects.ts applyTo`. Тож Swallow/Constrict/Engulf/Trample/Whelm — **в обсязі**. Дані — `scripts/srd/overrides/monster-actions.ts` (`MONSTER_ACTION_OVERRIDES`, спредиться поверх рядка); тип `Override` зараз дозволяє лише `spellEffects`/`dice`/`dieSides` — розширити на `targeting`/`resolution` (Task 10).
2. **STAGED_SAVE виражається наявним `saveEnds.tally` (Ч7a) — поля `staged` немає.** Sleep: `applyCondition incapacitated, saveEnds { ability: 'wisdom', tally: { successes: 1, failures: 1, onFail: [{ condition: 'unconscious', rounds: 10 }] } }` — `settleTally` (`systems/d20/rules/saves/save-ends.ts`) знімає incapacitated на першому успіху, на провалі ставить unconscious і переносить `concentrationOf`. Те саме для чотирьох Sleep Breath латунних драконів (Con, `rounds` за текстом). Хвіст: `onFail` не має `breakOnDamage` — «прокидається від шкоди» для unconscious не моделюється (записати у «Відкрито»). Conjure Elemental: аура вже моделює restrained+шкоду щоходу; лишається `SUMMON_FORM_CHOICE` (не Ч4) — `STAGED_SAVE` прибрати з вердикту, якщо опис не вимагає більшого.
3. **Розмір.** Учасник зараз розміру не має. Джерела: юніт — `statblock.size` (`types/units.ts`, `lib/schemas/units.ts`) → нове `abilities.size` (штампується поруч із `creatureType` у `from-unit.ts`, `refresh-from-source.ts`, трансформації `apply-transforms.ts`/`revert.ts`, інлайн-призов — `summon/inline-summon.ts` з `inline.size`). Раса персонажа структурованого розміру не має (лише текст `passiveAbility.description`) — персонаж іде у фолбек. WFRP — нова опційна точка `RuleSystemMagic.targetSize?(p)` (поруч із `targetHasTag`), реалізація в `systems/wfrp/rules/magic/index.ts` через `canonSizeOfParticipant`. Порядок: система → `abilities.size` → фолбек `combatStats.gridSize` (1 → medium, 2 → large, 3 → huge, 4 → gargantuan).
4. **LOS-хелпер є:** `wallsAllowSight(map, viewer, target)` (`lib/utils/battle/grid/sight.ts`: стіни + клітинки `blocksSight`). Для `ally`/`enemy` він уже перевіряється в `resolve.ts pickedOrError`; `requiresLineOfSight` потрібен для `area`/`template` (Horrific Visage). Без мапи — `true`.
5. **Статус — 422.** `resolvePicked` → `fail(API_ERRORS.BATTLE_SPELL_TARGET_FILTER)` → `cast-targets.ts:133 throw ruleErrorOf('invalid_target', …)` → `run-mutation.ts:86` → 422 (`code: 'invalid_target'`). Тест — у `lib/server/battles/__tests__/mutations/spell-mutation.test.ts` (там уже є 422-кейси).
6. **Зонні тригери `when` зараз не бачать.** `ZoneTriggerSchema.effects` = `NonRandomEffectSchema` (лише `BASE_EFFECTS`, без `when`); `fireTrigger` (`lib/utils/battle/spell/zone-fire.ts`) кожен ефект віддає в `applyEffect` з подією на одну ціль, сейв рахує сам (успіх без `saveHalf` — ранній вихід). Тому: дозволити `WhenSchema` у `ZoneTrigger.effects` і розгортати `when` у `fireTrigger` через `whenBranch` з контекстом `{ rules, map, save }` (сейв зони: `margin = total − dc`). Усі зони (розміщена, якірна, аура призову, burst) проходять через `fireTrigger` — одна точка.

## Global Constraints

- Ядро не називає системи/модулі; без нових записів у `ratchets/system-literals-exempt.json`/`system-imports-exempt.json`. Теги — лише `ruleSystemOf(rules).magic.targetHasTag`, розмір WFRP — лише `magic.targetSize`.
- Кожна нова умова/поле: Zod (лише опційні поля) + реєстр (`CONDITION_REGISTRY` або `registry/effects/flags.ts`) + редактор + summary (`abilityRegistry.summary.*`) + i18n `uk` і `en`. Серверна валідація дублює UI (фільтр — у `resolvePicked`/`resolveTemplate`, не лише в UI).
- Старі рядки (фільтр без нових полів, `resolution.save` без нових полів, прапорці без `vsCreatureTypes`/`consumeOn`, зонні тригери без `when`, умови без `save`/`map`/`rules` у контексті) поводяться як раніше — тест на кожне.
- Стан бою — лише в пайплайні `runBattleMutation`; відповіді — дельти. Маркер імунітету — звичайний `ActiveEffect` (знімається `removeEffects`, живе не довше бою).
- Імпорти лише `@/…`; `lib/utils` не імпортує `lib/server`; `registry/conditions.ts` не імпортує `grid/edges` (цикл) — лише `grid/occupancy`/`grid/geometry`/`grid/sight` ок, перевірить `pnpm cycles` контролер.
- Компоненти не імпортують `@/lib/api/*` і не викликають `fetch`; логіка редактора — у чистих функціях/хуках.
- Коментарі англійською, мінімальні; кирилиця в коді заборонена. Тести — у сусідніх `__tests__/`; фікстури — `lib/utils/abilities/__tests__/fixtures.ts` (`makeParticipant`), серверні — `lib/server/battles/__tests__/mutations/fixtures.ts`.
- Дані — лише в джерелах (`scripts/srd/overrides/*`, Grim — `data/templates/grim-d100/spells.json`, він і є джерелом, `scripts/templates/grim-d100/` містить лише валідатор). JSON SRD — через `pnpm srd:build`. Публікація шаблонів — НЕ робиться.

## Review Focus

1. **Гілки `saveResult` поза гейтом сейву, але не поза імунітетом:** `when saveResult` після успішного сейву з `onSuccess: 'none'` все одно застосовує свою гілку; ціль з `spellImmunity`/расовим імунітетом/маркером `immunityAfterSave` не отримує нічого; без `resolution.save` умова `false` — тести в Task 5.
2. **Обхід фільтра через API:** ціль, не схоплена кастером / більша за `max` / нежить при `excludeCreatureTypes` / за стіною при `requiresLineOfSight` — 422 від мутації, а не лише сірий жетон у UI; шаблон (`template`) мовчки відсіює таку ціль — тести в Task 4.
3. **Імунітет після сейву — по кастеру й заклинанню:** інший кастер тим самим заклинанням діє; той самий кастер іншим заклинанням діє; маркер не переживає бій і не дублюється при повторних успіхах — тести в Task 6.
4. **Зонні тригери з `when`:** аура з `when targetHasTag undead` б'є лише нежить; сейв зони, успішний без `saveHalf`, усе одно дає гілці `saveResult success` спрацювати? — **ні**: у зоні ранній вихід після успіху лишається (RAW: успіх = нічого), тож `saveResult` у зоні має сенс лише для `fail`/`byAtLeast`; тест фіксує це рішення — Task 7.
5. **Розмір без даних:** персонаж (немає `abilities.size`) з `gridSize` 1 читається як medium, юніт `gridSize: 2` без `statblock.size` — large; WFRP-учасник читає розмір через систему; d20-кампанія без `magic.targetSize` не падає — тести в Task 2.

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/abilities/schema/conditions.ts` | 4 нові `Condition` |
| `lib/utils/abilities/schema/effects.ts` | `disadvantage.consumeOn`, `*ForAttackers.vsCreatureTypes` |
| `lib/utils/spells/model/schema.ts` | `SpellTargetFilter` (+4), `resolution.save` (+2), `ZoneTrigger.effects` (+`when`) |
| `lib/constants/monster.ts`, `types/battle.ts`, `lib/utils/rules/systems/types-magic.ts`, `lib/utils/battle/saves/types.ts`, `lib/utils/battle/spell/cast/state.ts` | `CreatureSize`, `abilities.size`, `magic.targetSize`, `SaveRollInput.disadvantage`, `Outcome.save` |
| `lib/utils/battle/participant/size.ts` (new) | `participantSize`, `sizeIndex` |
| `lib/utils/abilities/registry/conditions.ts`, `lib/utils/abilities/engine/core/when.ts`, `registry/effects/when.ts`, `components/abilities/editor/ConditionEditor.tsx` | оцінка, реєстр, контекст, редактор умов |
| `lib/utils/battle/spell/target-filter.ts` + виклики (`targeting/picked.ts`, `targeting/aim.ts`, `flows/spell-pick.ts`, `lib/hooks/battle/useSpellBookTargets.ts`), `lib/server/compendium-import/adapters/spell-patterns/target-filter.ts` | фільтр |
| `lib/utils/battle/spell/cast/{effects,outcome}.ts`, `lib/utils/battle/spell/spell-immunity.ts`, `systems/d20/rules/saves/roll-save.ts` | `saveResult`, `saveModeIf`, `immunityAfterSave` |
| `lib/utils/battle/spell/zone-fire.ts`, `components/spells/form/effects/{EffectListEditor,ZoneTriggerEditor}.tsx` | `when` у зонах |
| `lib/utils/battle/attack/bonus-math.ts`, `lib/utils/abilities/registry/effects/{flags,static}.ts` | прапорці |
| `components/spells/form/fields/{SpellTargetFilterFields(new),SpellResolutionFields}.tsx`, `lib/utils/spells/editor/target-filter.ts` (new) | редактор |
| `scripts/srd/overrides/{spells,spells-riders,monster-actions}.ts`, `data/templates/grim-d100/spells.json`, `docs/superpowers/research/2026-11-28-content-gaps/{verdicts.json,coverage-after.md}` | дані |

---

### Task 1 (П1): Схеми й типи

**Files:**
- Modify: `lib/utils/abilities/schema/conditions.ts`, `lib/utils/abilities/schema/effects.ts` (~155–160, `FlagSchema`), `lib/utils/spells/model/schema.ts` (`SpellTargetFilterSchema` ~132, `ZoneTriggerSchema` ~108, `SpellResolutionSchema` ~190), `lib/constants/monster.ts`, `types/battle.ts` (`BattleParticipantAbilities` ~197), `lib/utils/rules/systems/types-magic.ts` (~314), `lib/utils/battle/saves/types.ts`, `lib/utils/battle/spell/cast/state.ts` (`Outcome`)
- Test: `lib/utils/abilities/schema/__tests__/p4-schemas.test.ts`

**Interfaces (Produces):**
```ts
// lib/constants/monster.ts
export type CreatureSize = (typeof MONSTER_SIZES)[number];
// types/battle.ts BattleParticipantAbilities
size?: CreatureSize;
// types-magic.ts RuleSystemMagic
/** The target's size on the 5e scale when the system models size its own way; undefined = core fallback */
targetSize?(target: BattleParticipant): CreatureSize | undefined;
// saves/types.ts SaveRollInput
disadvantage?: boolean;
// cast/state.ts Outcome
save?: { success: boolean; margin: number };
// schema/conditions.ts — Condition +=
| { type: 'targetSize'; who: ConditionSubject; min?: CreatureSize; max?: CreatureSize }
| { type: 'targetHasTag'; who: ConditionSubject; tags: string[] }
| { type: 'saveResult'; result: 'fail' | 'success'; byAtLeast?: number }
| { type: 'onTerrain'; who: ConditionSubject; kind: TerrainKind }
export const TERRAIN_CONDITION_KINDS = ['wall','barrier','hazard','difficult'] as const; // mirrors TerrainKind
// spells/model/schema.ts
SpellTargetFilterSchema += {
  sizes: z.object({ min: z.enum(MONSTER_SIZES).optional(), max: z.enum(MONSTER_SIZES).optional() }).refine(minMax).optional(),
  conditions: z.array(z.string().trim().min(1).max(40)).min(1).max(6).optional(), // special key GRAPPLED_BY_CASTER
  excludeCreatureTypes: z.array(z.string().trim().min(1).max(40)).min(1).max(10).optional(),
  requiresLineOfSight: z.literal(true).optional(),
}
export const GRAPPLED_BY_CASTER = 'grappledByCaster';
save resolution += {
  immunityAfterSave: z.object({ rounds: int 1..MAX_DURATION_ROUNDS optional, hours: int 1..24 optional }).refine(one of).optional(),
  saveModeIf: z.array(z.object({ if: ConditionSchema, mode: z.enum(['advantage','disadvantage']) })).min(1).max(3).optional(),
}
ZoneTriggerSchema.effects = z.array(z.discriminatedUnion('kind', [...BASE_EFFECTS, WhenSchema])).max(4)
export type ZoneEffect = z.infer<typeof ZoneTriggerSchema>['effects'][number];
// effects.ts FlagSchema
disadvantage += { consumeOn: z.literal('ownAttack').optional() }
disadvantageForAttackers / advantageForAttackers += { vsCreatureTypes: z.array(z.string().trim().min(1).max(40)).min(1).max(10).optional() }
```

**Decisions:**
- `minMax` (і в умові, і у фільтрі): хоча б одна межа; `min ≤ max` за індексом `MONSTER_SIZES` (refine у `discriminatedUnion` у Zod 4 допустимий — так уже зроблено для `template` у `SpellTargetingSchema`). Повідомлення — `abilities.validation.sizeRange` (uk/en у `messages/*/abilities.json`, Task 3 додає ключ разом з іншими i18n умов; тут — лише ключ у схемі).
- `saveResult.byAtLeast`: `int 1..20`. Семантика (Task 3/5): `fail` — `dc − total ≥ byAtLeast`; `success` — `total − dc ≥ byAtLeast`.
- `targetHasTag.tags`: `min(1).max(5)`, рядки як у `filter.tags`.
- `ZoneTrigger.effects` з `when` змінює тип: знайти всіх споживачів `trigger.effects`/`onEnter.effects` (`describe-spell-only.ts`, `zone-fire.ts`, `spell-patterns/anchored-zone.ts`, `summon-transform.ts`, `ZoneTriggerEditor`) і виправити типи (поведінку `when` дає Task 7; тут — компіляція).
- Не чіпати `NonRandomEffectSchema` (його використовують `when.then`, `randomOf`, `hitRider.save.onFail`) — вкладений `when` у `when` заборонений, як і було.

- [ ] Тести: кожна нова умова парситься; `targetSize` без меж і з `min > max` — помилка; фільтр зі `sizes`/`conditions: ['grappledByCaster','prone']`/`excludeCreatureTypes`/`requiresLineOfSight: true` парситься; `requiresLineOfSight: false` — помилка; `immunityAfterSave {}` — помилка; `saveModeIf` з 4 записами — помилка; зонний тригер з `when` парситься; старі рядки (фільтр `{ creatureTypes }`, `save` без нових полів, зона без `when`, `disadvantage` без `consumeOn`) — валідні без змін.
- [ ] Реалізація.
- [ ] Commit `feat(abilities): part 4 schemas (size/tag/save/terrain conditions, filter, save immunity and mode)`.

### Task 2 (П1): Розмір учасника

**Files:**
- Create: `lib/utils/battle/participant/size.ts`
- Modify: `lib/utils/battle/participant/from-unit.ts` (~263), `lib/utils/battle/participant/refresh-from-source.ts` (~94), `lib/utils/battle/transform/{apply-transforms,revert}.ts` (поруч із `creatureType`), `lib/utils/battle/summon/inline-summon.ts` (~46), `systems/wfrp/rules/magic/index.ts` (`WFRP_MAGIC`)
- Test: `lib/utils/battle/participant/__tests__/size.test.ts`, `systems/wfrp/__tests__/canon/target-size.test.ts`

**Interfaces (Produces):**
```ts
export const sizeIndex = (s: CreatureSize): number => MONSTER_SIZES.indexOf(s);
export function participantSize(p: BattleParticipant, rules?: Pick<Ruleset, 'system'>): CreatureSize;
export function sizeWithin(s: CreatureSize, range: { min?: CreatureSize; max?: CreatureSize }): boolean;
```

**Decisions:**
- `participantSize`: `(rules && ruleSystemOf(rules).magic.targetSize?.(p)) ?? p.abilities.size ?? GRID_FALLBACK[clamp(gridSize ?? 1, 1, 4)]`, де `{1:'medium',2:'large',3:'huge',4:'gargantuan'}`.
- Штамп `size: statblock.size` у `from-unit.ts` (як `creatureType`, лише коли є); `refresh-from-source.ts` переносить `fresh.abilities.size`; трансформація: форма дає свій `size`, `revert` повертає збережений (`TransformState.saved` += `size?`); інлайн-призов: `abilities.size = inline.size` (`SUMMON_INLINE_SIZES` ⊂ `MONSTER_SIZES` — перевірити; якщо ні — мапа).
- WFRP: `targetSize: (p) => WFRP_TO_5E[canonSizeOfParticipant(p)]`, `{ small: 'small', average: 'medium', large: 'large', enormous: 'huge', monstrous: 'gargantuan' }`; Tiny/Little уже читаються як small у `canonSizeOf` — лишити так (рій — `average` → medium).

- [ ] Тести: юніт зі `statblock.size: 'huge'` → `abilities.size === 'huge'` і `participantSize` huge; персонаж без `size`, `gridSize` 1 → medium; `gridSize: 2` без size → large; `gridSize` 7 → gargantuan; d20 rules без `targetSize` → фолбек; WFRP-учасник з `wfrpSize: 'enormous'` → huge (тест через `ruleSystemOf(wfrpRules)`); `sizeWithin('large', { max: 'medium' }) === false`, `{ min: 'large' }` → true; трансформація у форму `tiny` і назад.
- [ ] Реалізація.
- [ ] Commit `feat(battle): participant size (statblock, transform, summon, wfrp seam, grid fallback)`.

### Task 3 (П2): Оцінка нових умов, контекст, реєстр, редактор умов

**Files:**
- Modify: `lib/utils/abilities/registry/conditions.ts` (`ConditionContext`, `CONDITION_REGISTRY`, `describeCondition`, `evaluateCondition`), `lib/utils/abilities/engine/core/when.ts` (`whenBranch` приймає `ctx`), `lib/utils/abilities/registry/effects/when.ts` (передає `rules`/`map` з `i.ctx`), `components/abilities/editor/ConditionEditor.tsx` (`defaultFor`), `messages/{uk,en}/{abilityRegistry,abilities}.json`
- Test: `lib/utils/abilities/registry/__tests__/conditions-p4.test.ts`

**Interfaces:**
```ts
// ConditionContext +=
rules?: Pick<Ruleset, 'system'>;
map?: BattleMapConfig | null;
/** Save of the current target in this cast or zone tick; absent outside a save */
save?: { success: boolean; margin: number };
// when.ts
export function whenBranch(effect, i: { owner; targetId; participants; event; ctx?: Pick<ConditionContext, 'rules' | 'map' | 'save'> }): NonRandomEffect[];
export function conditionReadsSave(c: Condition): boolean; // recursive through not/all/any
```

**Decisions:**
- `targetSize`: `subjects(c.who).some(p => sizeWithin(participantSize(p, ctx.rules), c))`.
- `targetHasTag`: `const has = ctx.rules && ruleSystemOf(ctx.rules).magic.targetHasTag; return !!has && subjects(c.who).some(p => c.tags.some(t => has(p, t)))`.
- `saveResult`: `const s = ctx.save; if (!s) return false; if (c.result === 'fail') return !s.success && -s.margin >= (c.byAtLeast ?? 1); return s.success && s.margin >= (c.byAtLeast ?? 0)`.
- `onTerrain`: без `ctx.map?.terrain` → `false`; інакше `cellsOf(p, gridOf(ctx.map)).some(c => ctx.map.terrain[cellKey(c)]?.kind === kind)` (імпорт `grid/occupancy`, `grid/geometry`; не `grid/edges`).
- Реєстр: `targetSize: [WHO, {name:'min', select MONSTER_SIZES, optional}, {name:'max', …}]`; `targetHasTag: [WHO, {name:'tags', input:'strings'}]`; `saveResult: [{name:'result', select fail|success}, {name:'byAtLeast', number, optional}]`; `onTerrain: [WHO, {name:'kind', select TERRAIN_CONDITION_KINDS}]`. Опції розміру — підписи з наявних ключів розмірів юніта (знайти `units.json`/`gameTerms` ключі `tiny…gargantuan`; якщо їх немає — `abilityRegistry.options.size.*`).
- `describeCondition`: `summary.conditions.targetSize {who, min, max}` (ICU `select` на наявність меж), `targetHasTag {who, tags}`, `saveResult {result, byAtLeast}`, `onTerrain {who, kind}`.
- `defaultFor`: `targetSize → { who:'eventTarget', max:'medium' }`, `targetHasTag → { who:'eventTarget', tags:['undead'] }`, `saveResult → { result:'fail' }`, `onTerrain → { who:'eventTarget', kind:'difficult' }`.
- `targetHasTag` лишається видимою в редакторі для будь-якої системи (ключ ядра); у системі без `targetHasTag` оцінюється `false` — записати в abilities.md.
- `applyWhen` (здібності, тригери) передає `ctx: { rules: i.ctx.rules, map: i.ctx.map }`; `save` там не буває.

- [ ] Тести: кожна умова true/false; `saveResult` без `save` → false (старий шлях); `fail byAtLeast 5`: margin −5 → true, −4 → false; `success` margin 0 → true; `targetHasTag` без `rules` → false, з фейковою системою (`targetHasTag: (p,t)=>t==='x'`, див. `systems/wfrp/__tests__/canon/undead-filter.test.ts`) → true; `onTerrain` без мапи → false, учасник 2×2 з однією клітинкою `difficult` → true; `not targetSize` працює; `conditionReadsSave` бачить `saveResult` всередині `all/not`. Регресія: `hpAtMost`/`targetCreatureType` з новим контекстом без змін.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(abilities): targetSize, targetHasTag, saveResult, onTerrain conditions`.

### Task 4 (П2): Фільтр цілей — матчер, сервер, імпорт

**Files:**
- Modify: `lib/utils/battle/spell/target-filter.ts`, `lib/utils/battle/spell/targeting/{picked,aim}.ts`, `lib/utils/battle/flows/spell-pick.ts` (~325), `lib/hooks/battle/useSpellBookTargets.ts` (~54), `lib/server/compendium-import/adapters/spell-patterns/target-filter.ts`, `messages/{uk,en}/errors.json` (`battleSpellTargetFilter`)
- Test: `lib/utils/battle/spell/__tests__/target-filter.test.ts` (доповнити), `lib/server/battles/__tests__/mutations/spell-mutation.test.ts` (доповнити), `lib/server/compendium-import/adapters/spell-patterns/__tests__/target-filter.test.ts` (доповнити)

**Interfaces:**
```ts
export function matchesTargetFilter(
    p: BattleParticipant,
    filter: SpellTargetFilter | undefined,
    level: { spellLevel: number; castLevel?: number },
    rules?: Pick<Ruleset, 'system'>,
    scene?: { caster?: BattleParticipant; map?: BattleMapConfig | null }
): boolean;
```

**Decisions:**
- `sizes` → `sizeWithin(participantSize(p, rules), filter.sizes)`.
- `conditions` → будь-який: `key === GRAPPLED_BY_CASTER ? !!scene?.caster && conditionSourceIds(p, 'grappled').includes(scene.caster.basicInfo.id) : !!findEffectMarker(p, key)` (`conditionSourceIds` без `ps` — «відкриті» джерела не рахуються).
- `excludeCreatureTypes` → тип є і входить у список (norm як у `creatureTypes`) → `false`; без типу — проходить.
- `requiresLineOfSight` → `!scene?.caster || wallsAllowSight(scene.map, scene.caster, p)`.
- Усі 4 виклики передають `scene`: `picked.ts` — `{ caster: ctx.caster, map: ctx.map }`; `aim.ts resolveTemplate` — `{ caster, map }`; `spell-pick.ts` — `{ caster: scene.caster, map: scene.map }`; `useSpellBookTargets` — `{ caster, map }`.
- Текст помилки: uk «Ціль не підходить під обмеження заклинання (тип, розмір, стан, видимість, небезпека чи політ)», en аналогічно.
- Імпорт-патерн: `/\b(Tiny|Small|Medium|Large|Huge) or smaller\b/i` → `sizes.max`; `/\b(?:that is|that's) not an? (Undead|Construct)\b/i` → `excludeCreatureTypes` (лише коли формулювання стосується цілі; тест на 2 тексти й на відсутність хибного спрацювання).

- [ ] Тести (матчер): Medium-ціль проходить `max: medium`, Large — ні; `grappledByCaster`: схоплений кастером — так, іншим — ні, без `scene` — ні; `conditions: ['prone']` з маркером prone; `excludeCreatureTypes ['undead']`; LOS: стіна між кастером і ціллю → `false`, без мапи → `true`; старий фільтр без нових полів — як раніше.
- [ ] Тест мутації (Swallow, тест-кейс 1): юніт-кастер з грантом заклинання з `targeting { kind: 'enemy', filter: { sizes: { max: 'medium' }, conditions: ['grappledByCaster'] } }`; ціль не схоплена → 422, `code: 'invalid_target'`, стан не змінився; схоплена кастером Medium-ціль → ок; схоплена Large-ціль → 422. Template-ціль за фільтром відсіюється (не 422) — тест на `resolveTemplate`.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(spells): target filter by size, state, excluded types and line of sight (server + aim + UI)`.

### Task 5 (П3): Каст — `saveResult` у `when` і `saveModeIf`

**Files:**
- Modify: `lib/utils/battle/spell/cast/outcome.ts` (`resolveOutcome` ~415), `lib/utils/battle/spell/cast/effects.ts` (`applyTo` ~460), `systems/d20/rules/saves/roll-save.ts` (`rollSave` ~202)
- Test: `lib/utils/battle/spell/cast/__tests__/save-branches.test.ts`, `systems/d20/rules/saves/__tests__/roll-save-input-mode.test.ts`

**Decisions:**
- `resolveOutcome` (гілка save): `margin = r.autoFail ? -99 : dc === undefined ? 0 : total - dc`; після `resisted` — `save = { success, margin: success ? Math.max(0, margin) : Math.min(-1, margin) }` (легендарний опір перетворює провал на успіх з margin 0). `save` повертається в **усіх** виходах гілки, включно з `factor === 0` (`{ ...SKIPPED, save }`) і `negateEffects`.
- `saveModeIf`: перед `saves.roll` — для кожного запису `evaluateCondition(e.if, { owner: state.caster, participants: flow.ps, event: narrowEventTarget(null, casterId, id), rules: flow.ctx.rules, map: flow.ctx.map })`; є `advantage` → `advantage: true`, є `disadvantage` → `disadvantage: true` (обидва — обидва true, d20 зведе до normal).
- d20 `rollSave`: `input.advantage`/`input.disadvantage` → додаткова причина у `reasons.advantage`/`reasons.disadvantage` (мітка — `textRef('battleLog.saves.spellMode')`, uk/en у `battleLog.json`), далі звичайне зведення adv/dis. Стара семантика `advantage: true` не змінюється (adv + будь-яка dis → normal). WFRP-реалізацію `saves.roll` не чіпати (поле опційне, ігнорується).
- `applyTo` для `when`: `const outcome = outcomeFor(state, id)`; `branch = whenBranch(effect, { …, ctx: { rules, map: flow.ctx.map, save: outcome.save } })`. Якщо `conditionReadsSave(effect.if) && outcome.save` — гілка застосовується **без гейту** через новий внутрішній `applyWithOutcome(state, b, effectIndex, id, index, { skip: false, factor: 1, raceMultiplier: outcome.raceMultiplier })`; інакше — як зараз (`applyTo` → гейт). `applyTo` стає тонкою обгорткою `applyWithOutcome(..., outcomeFor(state, id))` — без зміни поведінки для решти ефектів.
- Імунітет/расовий імунітет/промах атаки дають `outcome` без `save` → гілки йдуть звичайним гейтом (нічого не застосується).

- [ ] Тести (тест-кейси 4, 5, 8, 9): Pseudodragon — `resolution save con`, `spellEffects: [cond poisoned, when { if: saveResult fail byAtLeast 5, then: [unconscious] }]`, фіксований `saveRolls`: total = dc−5 → poisoned + unconscious; dc−4 → лише poisoned; успіх → нічого. `when saveResult success then [X]` при `onSuccess: 'none'` і успіху → X застосовано. `when targetSize max medium then A else B` на дві цілі (Medium, Huge) в одному касті → A/B відповідно; `when onTerrain difficult` — те саме з мапою. Blight: `saveModeIf [{ if: targetCreatureType ['plant'], mode: 'disadvantage' }]` → рослина кидає з перешкодою (`state.saves[i].mode`), гуманоїд — normal. Старий каст без нових полів — той самий `state.saves`/HP (регресія). Імунна (`spellImmunity`) ціль із `when saveResult fail` — нічого. d20: `rollSave({ disadvantage: true })` → `mode: 'disadvantage'`; `{ advantage: true, disadvantage: true }` → normal; `advantage: true` + прапорець `saveDisadvantage` → normal (як раніше).
- [ ] Реалізація + i18n.
- [ ] Commit `feat(spells): per-target save result branches and conditional save mode`.

### Task 6 (П3): `immunityAfterSave`

**Files:**
- Modify: `lib/utils/battle/spell/spell-immunity.ts`, `lib/utils/battle/spell/cast/outcome.ts`, `messages/{uk,en}/{battleActions,battleLog}.json`
- Create: `lib/utils/battle/spell/save-immunity.ts`
- Test: `lib/utils/battle/spell/__tests__/save-immunity.test.ts`

**Interfaces:**
```ts
export const SAVE_IMMUNITY_PREFIX = 'core:save-immunity:';
export const saveImmunityKey = (spellId: string, casterId: string) => `${SAVE_IMMUNITY_PREFIX}${spellId}:${casterId}`;
export function withSaveImmunity(target: BattleParticipant, input: { spellId: string; spellName: string; caster: BattleParticipant; rounds?: number; hours?: number; round: number }): BattleParticipant;
// spell-immunity.ts
export function participantImmuneToSpell(participant, spellId, participants?, extra?, casterId?: string): boolean;
```

**Decisions:**
- Маркер — `ActiveEffect` через `addActiveEffect` (`lib/utils/battle/turn/effects.ts`): `abilityKey: saveImmunityKey(...)`, `name` = назва заклинання, `type: 'buff'`, `effects: []`, `source` = кастер, `duration`: `rounds` → `rounds`; `hours` → `PERMANENT_ROUNDS` (`lib/utils/battle/conditions/set.ts`, = до кінця бою). Повторний успіх — не додає другий (перевірка ключа).
- `resolveOutcome`: після сейву, якщо `success && def.resolution.immunityAfterSave` — `put(flow, withSaveImmunity(...))` + рядок `battleLog.spell.saveImmunity { target, spell }`.
- `participantImmuneToSpell(..., casterId)`: додатково `!!casterId && participant.battleData.activeEffects.some(e => e.abilityKey === saveImmunityKey(spellId, casterId))`. У `resolveOutcome` передати `state.caster.basicInfo.id`; інші виклики (`grid/hazard.ts` тощо) не змінюються.
- Не концентраційний (маркер не має `concentrationOf`) — переживає кінець касту, але не бій.

- [ ] Тести (тест-кейс 2, Horrific Visage): успішний сейв → маркер з ключем; повторний каст тим самим кастером — `battleActions.spell.immune`, ефектів нема, сейв не кидається; інший кастер тим самим заклинанням — діє; той самий кастер іншим заклинанням — діє; провал — маркера немає; `rounds: 2` — маркер спадає за 2 раунди (через наявний відлік ефектів); два успіхи поспіль (різні касти, маркер знятий вручну між ними `removeEffects`) — один маркер у будь-який момент.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(spells): immunity to the same caster's spell after a successful save`.

### Task 7 (П4): `when` у зонних тригерах

**Files:**
- Modify: `lib/utils/battle/spell/zone-fire.ts` (`fireTrigger` ~123–255), `components/spells/form/effects/EffectListEditor.tsx` (prop `allowWhen`), `components/spells/form/effects/ZoneTriggerEditor.tsx`, `lib/utils/abilities/registry/effects/describe-spell-only.ts` (якщо `list(…, describe)` не описує `when` — перевірити)
- Test: `lib/utils/battle/spell/__tests__/zone-when.test.ts`

**Decisions:**
- У `fireTrigger` зберегти `save` з кидка зони: `{ success: res.success, margin: src.dc === undefined ? 0 : res.total - src.dc }` (ранній вихід після успіху без `saveHalf` лишається — Review Focus 4).
- Цикл ефектів: `effect.kind === 'when'` → `whenBranch(effect, { owner, targetId, participants: next, event, ctx: { rules: ctx.rules, map: ctx.map, save } })` і кожен ефект гілки віддати в той самий тіло застосування (винести тіло циклу у локальну `applyOne(effect, i)`; `effectIndex` = `200 + i`).
- Редактор: `EffectListEditor` отримує `allowWhen?: boolean` → `kinds = allowWhen ? [...NESTED_KINDS, 'when'] : NESTED_KINDS`; `ZoneTriggerEditor` передає `allowWhen`. Картка `when` (Ч7b) уже вміє `then/else` — перевірити, що вкладений список усередині `when` не дає ще один `when`.

- [ ] Тести: аура `onTurnStart { effects: [when { if: targetHasTag ['undead'], then: [dealDamage …] }] }` з фейковою системою тегів — нежить отримує шкоду, жива — ні (Grim TB); `onEnter` з `save` і `when saveResult fail byAtLeast 5` — провал на 5 → гілка, на 2 → ні, успіх → нічого (ранній вихід); `when targetSize min large` у зоні; зона без `when` — той самий результат (регресія).
- [ ] Реалізація.
- [ ] Commit `feat(spells): conditional branches inside zone triggers`.

### Task 8 (П4): Прапорці — `vsCreatureTypes`, `disadvantage.consumeOn`

**Files:**
- Modify: `lib/utils/battle/attack/bonus-math.ts` (~213–245), `lib/utils/abilities/registry/effects/flags.ts` (`disadvantage`, `*ForAttackers`), `lib/utils/abilities/registry/effects/static.ts` (~88), `messages/{uk,en}/abilityRegistry.json`
- Test: `lib/utils/battle/attack/__tests__/for-attackers-types.test.ts`, `lib/utils/battle/attack/__tests__/consume-disadvantage.test.ts`

**Decisions:**
- `bonus-math`: записи `advantageForAttackers`/`disadvantageForAttackers` фільтрувати `!e.flag?.vsCreatureTypes || typeIn(e.flag.vsCreatureTypes, attacker.abilities.creatureType)`; `typeIn` — нормалізоване порівняння (як `norm` у `target-filter.ts`; винести спільний `creatureTypeIn(types, type)` у `lib/utils/battle/participant/creature-type.ts` і використати в `target-filter.ts` теж). Атакувальник без типу не підпадає під обмежений прапорець.
- `static.ts`: `consumeOn` береться також для `flag === 'disadvantage'`; далі наявний `consumeAttackEffects` знімає ефект після першої власної атаки носія.
- Реєстр: `disadvantage` — поля `[{ consumeOn select ['ownAttack'] optional }]` + describe `consume`; `*ForAttackers` — поле `vsCreatureTypes` `strings` optional + describe `types` (скопіювати поле/опис `vsCreatureTypes` із `saveAdvantage`).

- [ ] Тести (тест-кейси 6, 7): PfEG — `disadvantageForAttackers { vsCreatureTypes: ['fiend','undead'] }`: атакувальник-fiend → disadvantage, гуманоїд → normal, без `vsCreatureTypes` → усім (регресія). Vicious Mockery — спелом нанесено `disadvantage { consumeOn: 'ownAttack', duration 1 }`: перша атака цілі з перешкодою, ефект знято, друга — normal; без `consumeOn` — тримається.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(abilities): creature-type filter on attacker flags, consumable disadvantage`.

### Task 9 (П5): Редактор заклинання — «Фільтр цілей» і поля сейву

**Files:**
- Create: `components/spells/form/fields/SpellTargetFilterFields.tsx`, `lib/utils/spells/editor/target-filter.ts`
- Modify: `components/spells/form/fields/SpellTargetingFields.tsx` (показати секцію для `ally/enemy/area/template`), `components/spells/form/fields/SpellResolutionFields.tsx` (для `save`), `messages/{uk,en}/spellEditor.json`
- Test: `lib/utils/spells/editor/__tests__/target-filter.test.ts`, `components/spells/form/fields/__tests__/spell-target-filter-fields.test.tsx` (`// @vitest-environment happy-dom`)

**Interfaces:**
```ts
// lib/utils/spells/editor/target-filter.ts — pure, drops empty fields so old rows stay byte-identical
export function setFilterField<K extends keyof SpellTargetFilter>(f: SpellTargetFilter | undefined, key: K, value: SpellTargetFilter[K] | undefined): SpellTargetFilter | undefined;
export function setSaveExtra(res: SaveResolution, patch: Partial<Pick<SaveResolution, 'immunityAfterSave' | 'saveModeIf'>>): SaveResolution;
```

**Decisions:**
- Секція «Фільтр цілей» (згорнута за замовчуванням, як інші секції редактора — `Collapsible`/наявний патерн): `creatureTypes`, `excludeCreatureTypes` (чипи/`strings`-поле — перевикористати наявне поле рядків з `components/abilities/fields`), `tags`, `maxCr`, `maxCrPerLevel`, `movement` (toggle fly), `sizes.min/max` (селекти `MONSTER_SIZES` + «—»), `conditions` (мультиселект стандартних станів + `grappledByCaster`), `requiresLineOfSight` (switch). Порожнє поле видаляється (`setFilterField`), порожній фільтр → `undefined`.
- Поля сейву: `immunityAfterSave` (switch + число + одиниця rounds/hours), `saveModeIf` (до 3 рядків: `ConditionField` з `components/abilities/fields/ConditionField.tsx` + селект режиму).
- Компонент лише рендерить і кличе чисті функції; помилки схеми показуються через наявний `FieldErrors` за шляхом `targeting.filter.*`/`resolution.*`.

- [ ] Тести: `setFilterField` — встановлення/видалення, останнє поле → `undefined`; `setSaveExtra` без змін не додає ключів; компонент рендерить усі поля фільтра, зміна `sizes.max` кличе `onChange` з `{ sizes: { max: 'medium' } }`; секція не показується для `self`/`allAllies`.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(spell-editor): target filter section, save immunity and conditional save mode`.

### Task 10 (П5): Дані — SRD, Grim, вердикти, метрика

**Files:**
- Modify: `scripts/srd/overrides/monster-actions.ts` (тип `Override` += `Partial<Pick<SpellRow, 'targeting' | 'resolution'>>`), `scripts/srd/overrides/spells.ts` (PfEG ~801, Aura of Life ~1170, Sleep), `scripts/srd/overrides/spells-riders.ts` (Vicious Mockery ~344, Ensnaring Strike ~152, Blight, Slow), `data/templates/grim-d100/spells.json`, згенеровані `data/templates/srd-5.2/*.json` (`pnpm srd:build`), `docs/superpowers/research/2026-11-28-content-gaps/{verdicts.json,coverage-after.md}`
- Test: `scripts/srd/__tests__/filters-p4-overrides.test.ts`, `scripts/templates/grim-d100/__tests__/p4-grim.test.ts`

**Кроки й рішення:**
- [ ] **Спершу** `pnpm content:coverage --template srd-5.2` і `--template grim-d100` — записати числа «до» (FULL/PARTIAL/NONE по наборах) у нотатку для Task 11.
- [ ] Для кожного рядка прочитати `description` у JSON і вибрати найближче точне вираження. Орієнтири (RAW 2024):
  - **Swallow ×5:** `targeting` = наявне + `filter: { sizes: { max: 'medium' } /* Tarrasque: large */, conditions: ['grappledByCaster'] }` (розмір — з тексту). `ENGULF_SWALLOW`/`ESCAPE_RESTRAINED` лишаються.
  - **Constrict ×6, Whelm, Whirlwind, Boulder Toss, Deadly Leap, Fling, Conjure Infernal Chain, Engulf ×2:** якщо розмір обмежує саму ціль — `filter.sizes`; якщо лише побічний ефект («if Large or smaller, it has the Grappled condition») — загорнути ці ефекти в `when { if: { type: 'targetSize', who: 'eventTarget', max: … }, then: [...] }`.
  - **TARGET_FILTER_STATE:** Paralyzing Tentacles, Pummel, Tentacle Slam, Quick Grapple → `conditions: ['grappledByCaster']` або розмір — за текстом; Trample ×3 → `conditions: ['prone']`; Web Strand → за текстом (`BREAKABLE_RESTRAINT` лишається); Aura of Life — лише якщо виражається (умови з HP 0 немає: `hpAtMost` ≥ 1) — інакше лишити й записати.
  - **TARGET_CONDITION_FILTER:** Vampire/Vampire Spawn Bite → `conditions: ['grappledByCaster','incapacitated','restrained']`; Draining Kiss → `['charmed']` (наближення: не «саме цим кастером» — записати); Consume Memories — за текстом.
  - **TARGET_FILTER_EXCLUDE:** Disrupt Life → `excludeCreatureTypes: ['undead']`; Horrific Visage → `excludeCreatureTypes: ['undead']`, `requiresLineOfSight: true`, `immunityAfterSave: { hours: 24 }`.
  - **IMMUNITY_AFTER_SAVE:** Dreadful Glare, Horror Nimbus → `immunityAfterSave: { hours: 24 }` (`FEAR_INCOMPLETE` лишається).
  - **EFFECT_BRANCH_BY_TARGET_STATE:** Shield Bash → `when targetSize max medium then prone`.
  - **SAVE_MARGIN_BRANCH:** Pseudodragon Sting → `when saveResult fail byAtLeast 5 then unconscious (rounds за текстом, breakOnDamage: true)`.
  - **STAGED_SAVE:** Sleep, Sleep Breath ×4 → `saveEnds.tally { successes: 1, failures: 1, onFail: [{ condition: 'unconscious', rounds }] }` (див. відповідь 2); Conjure Elemental — лише вердикт.
  - **SAVE_MOD_BY_CREATURE_TYPE:** Blight → `saveModeIf [{ if: targetCreatureType ['plant'], mode: 'disadvantage' }]`; Ensnaring Strike → `saveModeIf [{ if: targetSize min large, mode: 'advantage' }]` (ефект у `hitRider.save` — перевірити, чи там є `resolution`; якщо ні — лише вердикт і запис у «Відкрито»); Slow — за текстом.
  - **FLAG_CREATURE_TYPE_FILTER:** PfEG → `disadvantageForAttackers { vsCreatureTypes: ['aberration','celestial','elemental','fey','fiend','undead'] }`.
  - **FLAG_CONSUME_DISADVANTAGE:** Vicious Mockery → `disadvantage { consumeOn: 'ownAttack', duration: { rounds: 1 } }`.
  - **Grim COND (4):** Spirit Pyre → `when targetHasTag ['undead'] then` додаткова шкода (fiend-тегу в системі немає — записати); Cold Verdict («слабкий/боягузливий»), Soil Vigour («гола земля» — немає виду `TerrainKind`), Elemental Exhale («за лором вручну») — лишаються, записати причину.
  - **Grim TB (7):** де текст — шкода/стан істотам з тегом в ауреолі/зоні (Purging Halo, Sanctum Glow, Fiend Sunder, Spirit Whirl, Howling Skull — прочитати) → `anchoredZone`/`createTerrain` з тригером `when targetHasTag`; «не можуть увійти/вийти» (Eightfold Seal, Quiet Circle) не виражається (немає `blockEntry`) — лишається NONE, записати.
- [ ] `pnpm srd:build`, `pnpm template validate srd-5.2`; для Grim — валідатор пака (`scripts/templates/grim-d100/validate.ts` через наявний тест/скрипт).
- [ ] Тести: читають згенерований JSON і валідують `SpellRowSchema`/`SpellEffectSchema` (зразок — `scripts/srd/__tests__/conditions-7b-overrides.test.ts`): Swallow ×5 — фільтр з `grappledByCaster` і `sizes.max`; Constrict — `when targetSize`; Horrific Visage — `excludeCreatureTypes`, `requiresLineOfSight`, `immunityAfterSave.hours 24`; Pseudodragon — `saveResult byAtLeast 5`; Sleep — `tally.onFail unconscious`; Blight — `saveModeIf`; PfEG — `vsCreatureTypes` (6); Vicious Mockery — `consumeOn`; Spirit Pyre — `targetHasTag`. Регресія: Grease/Fireball без змін.
- [ ] `verdicts.json`: прибрати закриті ключі з рядків; рядок без ключів → `FULL`. `pnpm content:coverage` «після» для обох шаблонів → розділ «Coverage after Part 4» у `coverage-after.md` (до/після).
- [ ] Commit `feat(content): part 4 data (target filters, save branches, save immunity, staged sleep)`.

### Task 11 (П6): Документація й what's new

**Files:** `docs/architecture/abilities.md`, `docs/architecture/battle.md`, `docs/STATUS.md`, `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`

- [ ] `abilities.md` — розділ «Умови й фільтри (Ч4 покриття здібностей)»: 4 умови і контекст (`rules`/`map`/`save`, без них — `false`), `conditionReadsSave` і зняття гейту, `targetHasTag` у системі без тегів = `false`, `participantSize` (порядок джерел), прапорці `vsCreatureTypes`/`disadvantage.consumeOn`, `STAGED_SAVE` через `tally` (без `staged`).
- [ ] `battle.md` — розділ з тією самою назвою: матчер фільтра й 4 точки виклику, `GRAPPLED_BY_CASTER`, LOS для area/template, 422 `invalid_target`, `Outcome.save` і margin, `saveModeIf` → `SaveRollInput.advantage/disadvantage`, маркер `core:save-immunity:<spell>:<caster>` і `participantImmuneToSpell(casterId)`, `when` у `fireTrigger`, `magic.targetSize`.
- [ ] `STATUS.md` — запис над 7b у форматі 7b: «Епік «Покриття здібностей», частина 4 — умови й фільтри (`feat/ability-coverage-p4`, ../dnd-tracker-filters, 2026-12-02, НЕ змерджено, шаблони НЕ опубліковано)»: спека/план, опис, «Гейти» (заповнює Task 12), «Приріст» (до/після з Task 10), «Відкрито» (unconscious від Sleep не прокидається від шкоди; розмір персонажа — лише фолбек; Draining Kiss — «charmed» будь-ким; Grim TB «не можуть увійти»; Cold Verdict/Soil Vigour/Elemental Exhale; `saveResult` у зоні після успіху не спрацьовує; що ще знайде Task 10).
- [ ] What's new: id `2026-12-02-spell-filters`, `audience: 'dm'`, на початок `CORE_WHATS_NEW`; `whatsNew.2026-12-02-spell-filters.{title,body}` uk/en (фільтр цілей за розміром/станом/типом/видимістю, гілки за результатом сейву, імунітет після сейву, Sleep засинає поетапно).
- [ ] Commit `docs(p4): abilities.md, battle.md, STATUS, what's new`.

### Task 12: Кінець частини (контролер)

1. `pnpm test:run` (один повний), `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`. Ратчети `system-imports`/`system-literals`/`i18n-exempt`/`cyrillic-comments` не ростуть; uk-бюджети маршрутів (`lib/i18n/test/route-budgets.ts`) — підняти лише на нові тексти, з поясненням у STATUS.
2. Падіння — виправлення Sonnet-агентом з точним списком тестів; повторно лише `pnpm test:related`.
3. Фінальне Opus-рев'ю гілки (Фокус рев'ю епіку + Review Focus цього плану); виправлення — Sonnet, без повторного рев'ю.
4. Дописати «Гейти» в запис STATUS; живий прогін (Swallow, Horrific Visage ×2 кастери, Sleep 2 ходи, Pseudodragon, PfEG) — лише за згодою власника; якщо не робився — так і записати.
5. Merge/push/публікація шаблонів — лише після «так» власника; при мерджі `git mv` spec і план у `docs/archive/superpowers/`.

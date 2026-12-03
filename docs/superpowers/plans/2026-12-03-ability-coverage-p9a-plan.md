# Покриття здібностей Ч9a — призов і перевтілення: план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** `summonInline` як повний статблок (мультиатака, здібності, масштаб за слотом), `scaling`/`duration` для бібліотечного `summon`, спільний час життя призваних, `chooseOne` між варіантами призову/форм, `transform` з меню форм/межею CR/формою на ціль/режимом `tempHp`, `naturalWeapon`; дані SRD + метрика.

**Architecture:** нові опційні поля в наявних схемах (`lib/utils/spells/model/schema.ts`, `lib/utils/abilities/schema/effects.ts`); рушій — чисті функції в `lib/utils/battle/{summon,transform,spell/cast,participant}`; сервер — лише перевірка вибору в `cast-pick.ts`; UI — наявні редактори spell-only видів і пікер касту.

**Tech Stack:** TypeScript strict, Zod, Vitest, React 19, next-intl.

**Spec:** `docs/superpowers/specs/2026-12-03-ability-coverage-p9-summon-transform-weapons.md` (розділ 9a). Виконавці читають spec + свою задачу.

## Global Constraints

- Усі нові JSONB-поля опційні; старі рядки парсяться й поводяться як раніше. Міграцій БД немає.
- Ядро не називає систем/модулів; нових записів у `ratchets/system-*-exempt.json` не додавати.
- Ефекти читаються лише через `collectModifiers`/`runAbilities`; стан бою змінюється лише через `runBattleMutation`; `snapshot` пишеться разом зі `snapshotHash`.
- Новий вид ефекту = Zod-схема + `SPELL_ONLY_EFFECTS` + `DEFAULTS` (`lib/utils/spells/editor/spell-only.ts`) + редактор (`components/spells/form/effects/spell-only-editors.ts`) + `describe-spell-only.ts` + `SPELL_ONLY_KINDS` (`cast/state.ts`) + i18n в `messages/uk` і `messages/en`.
- Тексти користувача — лише ключі i18n (кирилиця в коді заборонена ESLint). Коментарі — англійською, мінімальні.
- Імпорти через `@/…`; компоненти не імпортують `@/lib/api/*` і не роблять `fetch`.
- **Агентам:** запускати лише точкові тести (`pnpm test:run <files>` / `pnpm test:related <files>`); повний набір НЕ запускати. Заборонено `git stash`/`reset`/`checkout`/`clean`. Перед звітом DONE прогнати: `pnpm test:run lib/__tests__/system-core-imports.test.ts lib/__tests__/ui-scale.test.ts lib/i18n/__tests__/route-namespaces.test.ts` + `pnpm exec eslint --fix <touched files>` + `pnpm cycles`.

## Review Focus

1. Спелл без нових полів (Animate Dead, Polymorph у старому вигляді) кастується як раніше — Task 1/3/4 мають тест «старий рядок».
2. Каст через API з `optionIndex`/`pickedIds`, що не відповідають меню/межі CR, відхиляється (400) — Task 4.
3. Призваний концентраційним заклинанням зникає, коли кастер падає до 0 HP / знімає концентрацію — Task 2.
4. Надана `naturalWeapon` переживає `swap-gear` і зникає після кінця ефекту — Task 6.
5. `tempHp`-форма: шкода понад тимчасові HP іде у власні HP, форма спадає рівно при вичерпанні тимчасових — Task 4.

---

### Task 1: `summonInline` статблок + `scaling` (рушій)

**Files:**
- Modify: `lib/utils/spells/model/schema.ts` (`SummonInlineSchema`, `InlineAttackSchema` без змін)
- Modify: `lib/utils/abilities/schema/effects.ts` (`summon`: `scaling?`, `duration?`)
- Create: `lib/utils/battle/summon/scaling.ts`
- Modify: `lib/utils/battle/spell/cast/summon-inline.ts`, `lib/utils/battle/summon/inline-summon.ts`, `lib/utils/battle/summon/ability-summons.ts`, `lib/utils/abilities/registry/effects/summon.ts`, `lib/utils/abilities/engine/core/types.ts` (`SummonRequest`)
- Test: `lib/utils/battle/summon/__tests__/scaling.test.ts`, `…/__tests__/inline-summon.test.ts` (доповнити)

**Interfaces — Produces:**
```ts
// schema
export const SummonScalingSchema = z.object({
  hp: z.string().max(80).optional(), ac: z.string().max(80).optional(),
  attackBonus: z.string().max(80).optional(), damage: z.string().max(80).optional(),
  attacks: z.string().max(80).optional(),
}).strict();
// summonInline: attacks .max(6); multiattack?: int 1..6; abilities?: AbilitySchema[] max 6; scaling?: SummonScalingSchema
// summon (base): scaling?: SummonScalingSchema; duration?: DurationSchema (як у summonInline)

// lib/utils/battle/summon/scaling.ts
export interface ScalingContext { caster: BattleParticipant; slotLevel: number; spellLevel: number; spellDc: number; spellAttack: number }
export interface ResolvedScaling { hp?: number; ac?: number; attackBonus?: number; damage?: number; attacks?: number }
export function resolveSummonScaling(s: SummonScaling | undefined, ctx: ScalingContext): ResolvedScaling
export function applyResolvedScaling(p: BattleParticipant, r: ResolvedScaling): BattleParticipant
// SummonRequest gets: scaling?: ResolvedScaling; inline.multiattack?; inline.abilities?
```
`resolveSummonScaling`: `evaluateFormula(formula, { ...formulaContext(caster), slotLevel, spellLevel, spellDc, spellAttack })` (`lib/utils/battle/common/formula-evaluator`, `engine/core/flat.ts`), `Math.floor`, ловить виняток → поле пропускається. `spellAttack` — `spellAttackBonus(caster, rules)` (`battle/spell/power.ts`), `spellDc` — наявний `saveDc` касту.
`applyResolvedScaling`: `hp` → `maxHp`/`currentHp`; `ac` → AC; `attackBonus` → кожній атаці (заміна); `damage` → `damageBonus` кожної атаки (+); `attacks` → `attacksPerAction` (через те ж поле, що й `multiattack`).

- [ ] Тести `scaling.test.ts`: Summon Dragon формули (`ac:"14+slotLevel"`, `hp:"50+10*(slotLevel-5)"`, `attacks:"floor(slotLevel/2)"`) на slot 5/7/9 → 19/50/2, 21/70/3, 23/90/4; зламана формула `"foo+"` → поле відсутнє, решта є; `undefined` → `{}`.
- [ ] Тест inline: `summonInline` з `multiattack: 2`, 3 атаки, `abilities: [пасивка resistance fire]` → учасник має 3 атаки, `attacksPerAction` 2 (через `collectModifiers` stat query), здібність у `resolvedAbilities`. Тест «старий рядок» (без нових полів) — ідентичний результат до змін (snapshot-порівняння ключових полів).
- [ ] Реалізація: `inlineSummonRequests` рахує `scaling` (контекст з `castLevel`, `spell.level`, `saveDc`, `spellAttackBonus`), прокидає `multiattack`/`abilities`; `inlineUnitRow` кладе `multiattack` і `abilities`; якщо inline-юніт не йде шляхом `multiattackAbilities` (не statblock) — додати явну пасивку `modifyStat attacksPerAction` при `multiattack > 1`. `applyAbilitySummons` застосовує `applyResolvedScaling` після `scaleSummon` (для обох шляхів). `applySummon` (registry) додає в запит `scaling` лише коли є spell-контекст (`slotLevel` у `AbilityRunContext`, якщо немає — `0`; формули без змінних слота все одно рахуються).
- [ ] Тести зелені → commit `feat(summon): inline statblock — multiattack, abilities, slot scaling`.

### Task 2: спільний час життя призваних (`summonLife`)

**Files:**
- Modify: `types/battle.ts` (`BattleData.summonLife?`), `lib/utils/battle/summon/ability-summons.ts`, `lib/utils/battle/summon/inline-summon.ts`, `lib/utils/battle/summon/dismiss.ts`, `lib/utils/abilities/registry/effects/summon.ts` (передати `expiresRound`/`concentrationOf` для `summon` з `duration` у спелі)
- Test: `lib/utils/battle/summon/__tests__/dismiss.test.ts`

**Interfaces — Produces:** `summonLife?: { spellId: string; expiresRound?: number; concentrationOf?: { casterId: string; castId: string } }` (тип `concentrationOf` — той самий, що в `battleData.object`).

- [ ] Тести: inline з `hp: 40`, `expiresRound: 3` → на раунді 4 `DEAD`+`dismissed`, лог `battleLog.summon.vanishes`; концентраційний inline → кастер без концентрації (`anchorLive` false) → зник; бібліотечний `summon` у спелі з `duration` → зникає; `summon` зі здібності (без spellId/duration) → живе; старий `object` без `summonLife` → поводиться як раніше.
- [ ] Реалізація: `buildInlineSummon` ставить `summonLife` завжди (і `object`, як зараз, лише при `hp === null`); бібліотечний шлях — коли запит має `expiresRound` або `concentrationOf`. `expired()` читає `p.battleData.summonLife ?? p.battleData.object`.
- [ ] commit `feat(summon): lifetime for every spell summon`.

### Task 3: `chooseOne` з варіантами призову/форм

**Files:**
- Modify: `lib/utils/spells/model/schema.ts` (`ChooseOneSchema` у spell-схемі), `lib/utils/battle/spell/cast/state.ts` (`expandChosen`, новий `chosenSpellOnly`), `lib/utils/battle/spell/cast/resolve-effects.ts` (`registerFollowUps`), `lib/server/battles/mutations/spell/cast-pick.ts`, `lib/utils/battle/flows/spell-pick.ts` (пошук `transform` з `pick`/`options` враховує вибрану опцію: choice має `onOption`)
- Modify: `components/spells/form/effects/editors/ChooseOneOptionCard.tsx` (+ список видів опції), `lib/utils/abilities/registry/effects/describe-spell-only.ts` (опції spell-only видів)
- Test: `lib/utils/battle/spell/cast/__tests__/choose-one-summon.test.ts`, тест схеми

**Interfaces — Produces:**
```ts
export type ChooseOneOption = NonRandomEffect | GrantAbilityEffect | SummonInlineEffect | TransformEffect;
export function chosenSpellOnly(effects: SpellEffect[], optionIndex: number | undefined): SpellEffect[]
// = top-level spell-only effects (not chooseOne) + the chosen option when its kind ∈ SPELL_ONLY_KINDS
```
- [ ] Тести: Animate Dead `chooseOne [summonInline Skeleton, summonInline Zombie]` з `optionIndex: 1` → створено лише зомбі (`count` з upcast); `optionIndex` відсутній при наявній опції-призові → preflight відхиляє (наявний `optionInRange`); `chooseOne [transform{options}, heal]` з `optionIndex 0` вимагає `pickedId`; старий `chooseOne` з базовими опціями — без змін; схема відхиляє `chooseOne` з `summonInline` у **базовій** (не spell) схемі здібності.
- [ ] Реалізація: `inlineSummonRequests` і `transformRequests` отримують `chosenSpellOnly(source.definition.effects, params.optionIndex)` замість сирого списку; `expandChosen` не розкриває spell-only опцію (її беруть follow-up читачі); `cast-pick.ts` шукає `transform` через `chosenSpellOnly(definition.effects, data.optionIndex)`; `spell-pick.ts` для transform усередині опції ставить `choice.onOption = index`.
- [ ] Редактор: `ChooseOneOptionCard` дозволяє `summonInline`/`transform` (рендер через `SPELL_ONLY_EDITORS[kind]`), `describe` опції — через `describe-spell-only`. i18n ключі видів уже є.
- [ ] commit `feat(spells): chooseOne between summon and transform variants`.

### Task 4: `transform` — меню, межа CR, форма на ціль, `tempHp` (рушій + сервер)

**Files:**
- Modify: `lib/utils/spells/model/schema.ts` (`TransformSchema`), `lib/schemas/battles.ts` (`pickedIds`), `lib/utils/battle/types/spell-process.ts` (`CastSpellParams.pickedIds`), `lib/utils/battle/spell/cast/transform.ts`, `lib/utils/battle/transform/{types,apply-transforms,revert}.ts`, `types/battle.ts` (`TransformState.hpMode`), `lib/server/battles/mutations/spell/{cast-pick,cast-execute}.ts`
- Create: `lib/utils/battle/transform/form-rules.ts` (спільна перевірка для сервера й рушія; `formAllowed` переїжджає сюди)
- Test: `lib/utils/battle/transform/__tests__/form-rules.test.ts`, `…/__tests__/temp-hp-mode.test.ts`, `lib/server/battles/mutations/spell/__tests__/cast-pick-transform.test.ts`

**Interfaces — Produces:**
```ts
// schema
transform: { unitId?; options?: string[] (2..12); pick?: { creatureType?: string; maxCr?: number | 'casterLevel' | 'targetLevel' };
  perTarget?: true; hpMode?: 'pool' | 'tempHp'; revertAtZero: true; duration }
// superRefine: options XOR unitId; perTarget requires options or pick
// battles.ts: pickedIds: z.record(z.string().min(1).max(64), z.string().min(1).max(64)).optional() (≤ 12 keys)

// form-rules.ts
export interface FormCandidate { id: string; cr?: number | null; creatureType?: string | null }
export function formLimit(effect: TransformEffect, caster: BattleParticipant, target: BattleParticipant): number
export function formAllowed(effect: TransformEffect, form: FormCandidate, caster: BattleParticipant, target: BattleParticipant): boolean
// options → id ∈ options; pick → creatureType match (якщо задано) && cr ≤ formLimit; unitId → id === unitId
export function formFor(effect: TransformEffect, targetId: string, picked: { pickedId?: string; pickedIds?: Record<string,string> }): string | undefined
```
`formLimit`: `maxCr` число → воно; `'casterLevel'` → `caster.abilities.level`; `'targetLevel'` або відсутнє → `target.abilities.cr ?? target.abilities.level` (поточна поведінка).

- [ ] Тести `form-rules`: старий `pick{creatureType:'beast'}` без maxCr — як раніше; `maxCr: 4`; `pick` без `creatureType` (будь-який тип); `options` — id поза меню → false; `formFor` з `perTarget` бере `pickedIds[targetId]`, без — `unitId ?? pickedId`.
- [ ] Тести сервера: `cast-pick` з `perTarget` і пропущеною ціллю в `pickedIds` → `BATTLE_SPELL_PICK_REQUIRED`; форма поза меню/CR → `BATTLE_SPELL_PICK_INVALID`; валідний набір → проходить.
- [ ] Тести `tempHp`: ціль 30/30 HP, форма maxHp 20 → після transform `currentHp` 30, `tempHp` 20, стати форми; шкода 25 → `tempHp` 0, `currentHp` 25, форма спала (стати відновлено, `tempHp` 0); шкода 10 → форма тримається. `pool`-режим — наявні тести без змін.
- [ ] Реалізація: `transformRequests` — `unitId = formFor(...)` на кожну ціль; `TransformRequest` несе `hpMode`; `applyTransforms`/`intoForm`: при `tempHp` не чіпає `currentHp`, ставить `tempHp = form.maxHp`, `maxHp` лишає цілі; `revertOnZero` для `hpMode === 'tempHp'` спрацьовує, коли `tempHp === 0` після шкоди (без перенесення надлишку — стандартна шкода вже пройшла), відкат не відновлює збережені `currentHp`/`tempHp`. `cast-pick.ts` використовує `formAllowed`/`formFor` (прибрати дубль `typeOk/crOk`).
- [ ] commit `feat(transform): form menu, CR cap, per-target forms, tempHp mode`.

### Task 5: UI `transform` — пікер і редактор

**Files:**
- Modify: `lib/utils/battle/flows/spell-pick.ts` (`choice: { kind:'unit', creatureType?, options?, maxCr?, perTarget? }`), `lib/utils/battle/flows/spell-flow.ts` (+ `pickedIds`, дія `pickFor {targetId, id}`, `choiceMissing` для perTarget = кожна ціль має форму; у запит `pickedIds`), `lib/utils/battle/flows/spell-flow-types.ts`, `lib/hooks/battle/spells/useCastChoices.ts` (фільтр `options`/`maxCr`/тип через `formLimit` логіку — без дублю: імпорт `formLimit` з `form-rules.ts`), `components/battle/wizards/spellbook/SpellCastDialog.tsx` (perTarget: рядок на ціль з select)
- Modify: `components/spells/form/effects/editors/TransformEditor.tsx` (поля `options` — мультивибір юнітів, `maxCr`, `perTarget`, `hpMode`, `creatureType` опційний), `describe-spell-only.ts` (transform: меню/межа/tempHp)
- Modify: `messages/{uk,en}/*.json` (ключі редактора й пікера — у тих неймспейсах, де лежать наявні ключі `TransformEditor`/пікера)
- Test: `lib/utils/battle/flows/__tests__/spell-flow-per-target.test.ts`, тест describe

- [ ] Тести flow: perTarget з 2 цілями — `choiceMissing` true доки обидві не вибрані; запит містить `pickedIds`; зміна цілей скидає `pickedIds` для прибраних; без perTarget — наявна поведінка `pickedId`.
- [ ] Тест describe: `transform{options:[a,b], hpMode:'tempHp'}` → ключі меню й tempHp.
- [ ] Реалізація UI за наявними патернами діалогу (без нових примітивів; `components/ui` select). i18n обидві мови.
- [ ] commit `feat(transform): per-target form picker and editor fields`.

### Task 6: `naturalWeapon` — тимчасова атака

**Files:**
- Modify: `lib/utils/spells/model/schema.ts` (+ `NaturalWeaponSchema` у `SPELL_ONLY_EFFECTS`), `lib/utils/spells/editor/spell-only.ts`, `components/spells/form/effects/spell-only-editors.ts`, `lib/utils/abilities/registry/effects/describe-spell-only.ts`, `lib/utils/battle/spell/cast/state.ts` (`SPELL_ONLY_KINDS`), `lib/utils/battle/spell/cast/resolve-effects.ts` (follow-up), `types/battle.ts` (`ActiveEffect.grantedAttacks?: BattleAttack[]`), `lib/server/battles/mutations/swap-gear/swap-gear-mutation.ts`, `lib/server/battles/mutations/refresh-sources/refresh-sources-mutation.ts`, точка зняття timed effects (знайти: через яку функцію проходять `removeEffects` і закінчення тривалості/концентрації — найімовірніше `lib/utils/battle/conditions/query.ts` + тік ефектів; якщо точок кілька — виклик у `withPlacement` `pipeline/post-mutation.ts`, як `dismissExpiredSummons`)
- Create: `lib/utils/battle/participant/granted-attacks.ts`, `lib/utils/battle/spell/cast/natural-weapon.ts`, `components/spells/form/effects/editors/NaturalWeaponEditor.tsx`
- Modify: `messages/{uk,en}` (`spellEffects.kinds.naturalWeapon` + поля)
- Test: `lib/utils/battle/participant/__tests__/granted-attacks.test.ts`, `lib/utils/battle/spell/cast/__tests__/natural-weapon.test.ts`

**Interfaces — Produces:**
```ts
export const NaturalWeaponSchema = z.object({ kind: z.literal('naturalWeapon'),
  attack: InlineAttackSchema.extend({ ability: z.enum([...ABILITY_KEYS, 'spellcasting']).optional(), magical: z.boolean().optional() }),
  target: z.enum(['self', 'targets']), duration: DurationSchema }).strict();
export function syncGrantedAttacks(p: BattleParticipant): BattleParticipant // strip `granted:*`, append from active effects' grantedAttacks
export function naturalWeaponEffects(state: SpellCastState, effects: SpellEffect[], castId: string, round: number): ParticipantUpdate[] // upsertTimedEffect with grantedAttacks
```
Атака: `id = granted:<castId>:<n>`, `type` з `range` як у inline, `ability: 'spellcasting'` → `primaryAbility`-сумісне поле атаки (перевірити, чи `BattleAttack` має поле ability; якщо ні — `attackBonus` рахувати при касті як `spellAttackBonus`, damage flat = модифікатор заклинальної характеристики), `magical` → `properties` магічна.
- [ ] Тести: `syncGrantedAttacks` ідемпотентний; атака з'являється після касту Alter Self-подібного спела; після зняття ефекту (тривалість/концентрація) атаки немає; після `swap-gear` перебудови — атака лишилась; старі учасники без `grantedAttacks` — без змін.
- [ ] Реалізація + редактор (поля атаки — перевикористати редактор атак із `SummonInlineEditor`, якщо він виокремлений; інакше винести спільний `InlineAttackFields` і вжити в обох).
- [ ] commit `feat(spells): naturalWeapon grants a timed attack`.

### Task 7: редактор `summonInline` + описи

**Files:**
- Modify: `components/spells/form/effects/editors/SummonInlineEditor.tsx` (поля `multiattack`, ліміт 6 атак, `abilities` через наявний `AbilityListEditor`, `scaling` — 5 текстових полів формул з підказкою змінних), `lib/utils/abilities/registry/effects/describe-spell-only.ts` (summonInline: мультиатака, здібності N, масштаб), `lib/utils/abilities/registry/effects/summon.ts` (`describeSummon`: scaling/duration), `messages/{uk,en}`
- Test: тест describe; `lib/i18n/__tests__/label-keys-editors.test.ts` має пройти

- [ ] Тест describe: inline з `multiattack: 2` + `scaling.hp` → опис містить ключі мультиатаки й масштабу; старий inline — опис без змін.
- [ ] Реалізація за патернами сусідніх редакторів; ui-scale ратчет зелений.
- [ ] commit `feat(spells): summonInline editor — multiattack, abilities, scaling`.

### Task 8: дані SRD + метрика

**Files:**
- Modify: `scripts/srd/overrides/spells-utility.ts`, `scripts/srd/overrides/spells-riders.ts` (2024-варіанти мають пріоритет — правити там, де лежить запис 2024), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, `docs/STATUS.md`

- [ ] `pnpm content:coverage --template srd-5.2` → зберегти «до».
- [ ] Дані: Arcane Hand (`multiattack`, `abilities`: Forceful/Grasping як дії-здібності, `scaling.damage` +2d8 за слот через `damage`-формулу або `upcastEvery`-еквівалент — вибрати виразне); Summon Dragon (`scaling` як у Task 1, `abilities`: Breath Weapon); Animate Dead (`chooseOne` Skeleton/Zombie); Animate Objects (`chooseOne` розміри); Conjure Animals / Giant Insect / Conjure Elemental (`chooseOne` варіантів); Polymorph (`hpMode:'tempHp'`, `pick{creatureType:'beast', maxCr:'targetLevel'}`); Shapechange (`target self`, `pick{maxCr:'casterLevel'}`, `hpMode:'tempHp'`); True Polymorph (істота→істота, `hpMode:'tempHp'`, лишити note про об'єкти); Animal Shapes (`perTarget`, `pick{creatureType:'beast', maxCr:4}`); Alter Self (`chooseOne [grantAbility плавання, naturalWeapon 1d6 spellcasting magical]` + note).
- [ ] Валідація шаблону: `pnpm test:related scripts/srd/overrides/spells-utility.ts scripts/srd/overrides/spells-riders.ts`.
- [ ] `verdicts.json`: закриті → `FULL`, `keys: []`; з лишками (OBJECT_TARGETING, MOVING_ZONE, MOUNT_RIDE…) → `PARTIAL` з рештою ключів.
- [ ] `pnpm content:coverage --template srd-5.2` «після» → рядок у `docs/STATUS.md` (FULL/PARTIAL/NONE до→після).
- [ ] commit `data(srd): part 9a summon/transform spells + coverage`.

---

## Після задач (контролер)

Один повний `pnpm test:run`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`; `pnpm cycles`; `pnpm lint:dirs --changed main`; одне Opus-рев'ю гілки → хвиля виправлень; `/simplify`; оновити `docs/architecture/{abilities,battle}.md`, `docs/STATUS.md`. Шаблони не публікувати. Merge — лише після «так» власника в тимчасовому worktree, `git mv` плану 9a в `docs/archive/superpowers/` у merge-коміті (spec лишається до кінця 9b); без push.

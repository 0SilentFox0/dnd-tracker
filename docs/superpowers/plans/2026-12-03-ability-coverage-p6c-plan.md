# Покриття здібностей Ч6c — магія WFRP: план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Кроки — чекбокси `- [ ]`.

**Мета:** закрити категорії аудиту Grim RT (13), SD (4), FP (6), MC (25): опір цілі заклинанню через перевірку системи, модифікатори касту/розвіювання, тимчасову Фортуну, кілька станів із тривалістю від атрибута лору.

**Архітектура:** ядро отримує лише безіменні точки розширення: `resolution.kind: 'systemTest'` і необов'язковий `RuleSystemTestedMagic.resistTest`, `participants` у `CastTestCtx`, `sl` в `magic.attribute`. Уся семантика (навички, складність, SL, Фортуна) живе в `systems/wfrp`. Нові модуль-ефекти WFRP (`wfrpCastMod`, `wfrpFortune`) збираються тим самим `collectModifiers({ systemKind })`, що й `wfrpTestMod` із 6b.

**Spec:** `docs/superpowers/specs/2026-12-02-ability-coverage-p6-rolls-tests.md`, розділ «6c». Аудит: `docs/superpowers/research/2026-11-28-content-gaps/gap-grim.md`.

**Гілка/worktree:** `feat/ability-coverage-p6c` у `../dnd-tracker-magic`, від merge-коміту `b57957c17` (main 6893d72c1 + 6a/6b, ще не в локальному main).

## Глобальні обмеження

- Ядро не називає систем: жодних `'wfrp'`, Fortune, SL-лексики в `lib/**`. Ратчети `system-literals`/`system-imports` не ростуть, `pnpm cycles` = 0.
- Нові коментарі — лише англійською, мінімальні. Тексти UI — ключі в `messages/{en,uk}/*.json`.
- Агенти **не запускають** повний `pnpm test:run`; лише `pnpm test:run <файли>` / `pnpm test:related`. Заборонено `git stash/reset/checkout/clean`.
- Старі дані валідні без змін: `attribute` як об'єкт, спели без `resolution`, `resolution.kind:'auto'`.
- d20-кампанія не бачить нічого нового: `systemTest` не пропонується без `magic.tested.resistTest`, а WFRP-ефекти не потрапляють у d20-редактор (ownership).

## Рішення (відхилення від spec — підтвердити на рев'ю плану)

1. **`systemTest` без `onFail/onPass`-списків ефектів.** Провал цілі = застосовуються звичайні `spellEffects` + `attribute` (як провалений сейв). Успіх = `onPass: 'none' | 'half'` (як `onSuccess` у `save`). Повторна перевірка (`repeat`) моделюється через `attribute[].endTest`: стан тримається, доки ціль не пройде тест наприкінці раунду. Друга паралельна мова ефектів не потрібна, а RT-рядки покриваються.
2. **`wfrpCastMod.incoming`** зменшує SL **касту** заклинателя, коли серед цілей є носій (Spellward Shout −2), і через це послаблює й опозиційний `systemTest`. `outgoing` додається до власного касту, `dispel` — до тесту розвіювання.
3. **`wfrpFortune`** — ефект заклинання. Його читає сам WFRP-каст (`casterUpdate`: SL відомий там), а не runtime-`apply`. Обсяг: тільки `self` (fickle-omen/share та ill-starred-mark/forceReroll — поза обсягом, PARTIAL).
4. Аура (`target: 'allAllies'`) не має обмеження дальності — так уже працює `collectModifiers`; Spellward Shout лишається PARTIAL з ключем `SD-RANGE`.

## Фокус рев'ю

1. Спел без `resolution`/з `auto` у WFRP кастується як і раніше: ворота `cast/index.ts:~55` і `cast-preflight.ts:128` пропускають `auto` **і** `systemTest`, решту відкидають.
2. Масовий `systemTest` (зона з 3 цілями): кожна ціль кидає окремо, а успіх однієї не пропускає інших.
3. Тимчасова Фортуна: витрачена до кінця тривалості не віднімається вдруге, Фортуна не стає < 0, постійний пул не зачіпається.
4. `attribute` як масив у старому редакторі/серіалізаторі (`lib/utils/spells/model/read.ts`) — round-trip без втрат; об'єкт лишається об'єктом.
5. `perSl` при SL 0 касту → мінімум 1 рівень, а не 0 (рядок «стан +1 рівень за кожні N SL» не має стати порожнім).

---

### Task 1: `wfrpCastMod` + повний список учасників у касті

**Files:**
- Modify: `systems/wfrp/rules/ability-effects.ts`, `systems/wfrp/rules/trait-kinds.ts` (`WFRP_EFFECT_KINDS`), `systems/wfrp/rules/ability-effect-rows.ts`, `messages/{en,uk}/abilityRegistry.json` (`effects.wfrpCastMod.*`, `summary.effects.wfrpCastMod`)
- Create: `systems/wfrp/rules/magic/cast-mod.ts`, `systems/wfrp/rules/magic/__tests__/cast-mod.test.ts`
- Modify: `lib/utils/rules/systems/types-magic.ts` (`CastTestCtx.participants?: readonly BattleParticipant[]`), `lib/utils/battle/spell/cast/cast-test.ts` (передати `state.flow.ps`), `systems/wfrp/rules/magic/cast-test/setup.ts`, `systems/wfrp/rules/magic/dispel.ts`

**Interfaces:**
- Produces:
  ```ts
  WfrpCastModSchema = z.strictObject({
    kind: z.literal('wfrpCastMod'),
    direction: z.enum(['incoming', 'outgoing', 'dispel']),
    sl: z.number().int().min(-6).max(6).refine((n) => n !== 0),
    target: z.enum(['self', 'allAllies', 'allEnemies']).optional(),
  });
  export function wfrpCastModSl(ps: readonly BattleParticipant[], id: string, direction: 'incoming'|'outgoing'|'dispel'): number
  export function incomingCastSl(ps: readonly BattleParticipant[], targets: readonly GridPoint[] | undefined): number // sum over occupants of target cells
  ```
- Реалізація `wfrpCastModSl` повторює `wfrpTestBonus` (`percentile/test-bonus.ts:51`): `collectModifiers(ps, id, { systemKind: 'wfrpCastMod' })`, фільтр за `direction`, сума `sl`. Рядок у редакторі: `static: true`, pickable, поля `direction` (select), `sl` (num), `target` (select, optional).

- [ ] **Step 1: тести (падають).** У `cast-mod.test.ts`:
  - талант `outgoing +1` → `castSetup(...).slModifier` на 1 більший, ніж без нього (той самий `presetRoll`);
  - ціль-носій `incoming −2` у `ctx.targets` → slModifier −2; носій поза клітинками цілей → 0;
  - союзник з аурою `wfrpTestMod {test:'language', sl:1, target:'allAllies'}` тепер видимий у `castSetup` (раніше передавався лише `[caster]`);
  - `wfrpDispel` з `dispel +2` у розвіювача → `sl` тесту на 2 більший;
  - без `participants` у ctx — результати ідентичні до 6c (зворотна сумісність).
- [ ] **Step 2:** `pnpm test:run systems/wfrp/rules/magic/__tests__/cast-mod.test.ts` → FAIL.
- [ ] **Step 3:** реалізація. У `castSetup`: `const ps = ctx.participants ?? [caster]`; `wfrpTestBonus(ps, …)` (замість `[caster]`); `slModifier += wfrpCastModSl(ps, casterId, 'outgoing') + incomingCastSl(ps, ctx.targets)`. Для `incomingCastSl` потрібен хелпер «учасник у клітинці»: шукати наявний (`grep -rn "participantAt\|occupantOf" lib/utils/battle`), нового не писати. `wfrpDispel`: до `slModifier` додати `wfrpCastModSl([dispeller], dispeller.basicInfo.id, 'dispel')`. Зареєструвати схему в `WFRP_EFFECT_SCHEMAS`, `WFRP_EFFECT_KINDS`, рядок + i18n (en/uk).
- [ ] **Step 4:** тест PASS + `pnpm test:run lib/utils/abilities/schema/__tests__/trait-effects.test.ts lib/utils/abilities/__tests__/editor.test.ts` (оновити golden/fixtures describe, якщо вони перелічують ефекти).
- [ ] **Step 5:** commit `feat(wfrp): wfrpCastMod outgoing/incoming/dispel, full participant list in cast setup`.

### Task 2: `resolution.kind: 'systemTest'` + `resistTest` WFRP

**Files:**
- Modify (core): `lib/utils/spells/model/schema.ts:280` (`SpellResolutionSchema`), `lib/utils/rules/systems/types-magic.ts` (`RuleSystemTestedMagic.resistTest?`), `lib/utils/battle/spell/cast/outcome.ts` (`resolveOutcome`, гілка поруч із `save`), `lib/utils/battle/spell/cast/index.ts:~55-66`, `lib/server/battles/mutations/spell/cast-preflight.ts:128`, `lib/utils/spells/model/read.ts` (parse/serialize), `lib/server/content/json-schema.ts`, `components/spells/form/spell-form-defaults.ts` (`MAGIC_RESOLUTION_KEYS = ['auto', 'systemTest']`), інші місця з `switch (resolution.kind)`, які покаже `tsc` (`flows/spell-pick.ts:277`, `balance/stats.ts:176`, `hooks/spells/useSpellMechanics.ts:34`)
- Create: `systems/wfrp/rules/magic/resist-test.ts`, `systems/wfrp/rules/magic/__tests__/resist-test.test.ts`, `lib/utils/battle/spell/cast/__tests__/system-test-outcome.test.ts`
- Modify (UI): `systems/wfrp/ui/spells/SpellMagicFields.tsx` (поля `test`, `difficulty`, `opposed`, `onPass`), `messages/{en,uk}/spells.json` (або той namespace, де лежать ключі resolution — знайти grep-ом `"attack"` поруч із `"save"`)

**Interfaces:**
- Produces (core, без системних слів):
  ```ts
  { kind: 'systemTest', test: z.string().min(1).max(40), difficulty: z.string().max(20).optional(),
    opposed: z.boolean().optional(), onPass: z.enum(['none', 'half']).default('none') }
  // RuleSystemTestedMagic
  resistTest?(ctx: ResistTestCtx): ResistTestResult;
  interface ResistTestCtx { target: BattleParticipant; caster: BattleParticipant; participants: readonly BattleParticipant[];
    test: string; difficulty?: string; opposed?: boolean; castSl: number; rules: Ruleset; rng: Rng; presetRoll?: number }
  interface ResistTestResult { passed: boolean; lines: LogLine[] }
  ```
- WFRP `wfrpResistTest(ctx)`: ціль `target` = значення навички/характеристики `test` (той самий резолвер, що в `rollWfrpSheetTest`, `systems/wfrp/rules/sheet-test/index.ts`; не дублювати). `slModifier = DIFFICULTY_SL[difficulty ?? 'average'] + wfrpTestBonus(participants, target.id, refOf(test)).sl + selfSlMod(target)`, режими — через `resolveModeSources`. Без `opposed` `passed = test.passed`, з `opposed` — `passed = test.sl >= castSl`. Тест-ключ і складність невідомі → `passed: false` з рядком логу (без падіння).
- `outcome.ts`: `castSl` брати з результату касту, що вже лежить у стані касту (шукати, де `settleCastTest` бере `cast.sl`; якщо outcome рахується раніше за settle — передати sl через `SpellCastState`). `passed` → `onPass === 'none' ? skip : factor 0.5`.

- [ ] **Step 1: тести (падають).**
  - `resist-test.test.ts`: Cool 40, presetRoll 30, average → passed; presetRoll 70 → failed; `wfrpTestMod cool +2` у цілі перевертає межовий провал; `opposed` при castSl 3 і SL цілі 2 → failed, при SL 3 → passed; невідомий `test` → failed + лог.
  - `system-test-outcome.test.ts` (ядро, з фейковим `resistTest`): passed+`none` → skip; passed+`half` → factor 0.5; failed → effects; система без `resistTest` → спел зі `systemTest` відхиляється воротами як mismatch; 3 цілі кидають незалежно (Фокус 2).
  - Схема: спел без `resolution` і з `auto` парситься як раніше; d20 (`SPELL_RESOLUTION_KEYS`) не містить `systemTest`.
- [ ] **Step 2:** запустити обидва файли → FAIL.
- [ ] **Step 3:** реалізація: схема → тип → ворота (`auto` | `systemTest`, якщо `magic.tested?.resistTest`) → outcome → read/json-schema → WFRP `resistTest` у `WFRP_TESTED_MAGIC` (`systems/wfrp/rules/magic/index.ts`) → поля редактора у `SpellMagicFields.tsx` (`test` — select з `WFRP_TEST_KEYS` із 6b, `difficulty` — select з ключів `DIFFICULTY_SL`) + i18n.
- [ ] **Step 4:** PASS; `pnpm test:related lib/utils/spells/model/schema.ts lib/utils/battle/spell/cast/outcome.ts`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit` (exhaustive switch-і).
- [ ] **Step 5:** commit `feat(spells): systemTest resolution resolved by the rule system's resistTest; wfrp implementation`.

### Task 3: `casting.magic.attribute` → список станів

**Files:**
- Modify: `lib/utils/spells/model/schema.ts:~55` (`SpellMagicSchema.attribute`), `lib/utils/rules/systems/types-magic.ts` (`attribute(…, round, rules?, sl?)`), `lib/utils/battle/spell/cast/cast-test.ts` (`applyCastAttribute` передає sl касту), `systems/wfrp/rules/magic/attribute.ts`, `systems/wfrp/ui/spells/SpellMagicFields.tsx` (рядки з add/remove), `lib/utils/spells/model/read.ts`
- Create: `lib/utils/spells/model/attributes.ts` (`attributesOf`)
- Test: `systems/wfrp/rules/magic/__tests__/attribute.test.ts` (доповнити), `lib/utils/spells/model/__tests__/attributes.test.ts`

**Interfaces:**
- Produces:
  ```ts
  const AttributeEntrySchema = z.object({
    condition: z.string().min(1).max(40),
    levels: z.number().int().min(1).max(3).optional(),
    perSl: z.number().int().min(1).max(6).optional(),         // +1 level per N cast SL, min 1 level
    rounds: z.union([z.number().int().min(1).max(100), z.object({ formula: z.string().max(40) })]).optional(),
    endTest: z.string().max(40).optional(),                   // test key the bearer rolls at round end to shed it
  });
  attribute: z.union([AttributeEntrySchema, z.array(AttributeEntrySchema).min(1).max(4)]).optional()
  export function attributesOf(magic: { attribute?: … } | undefined): AttributeEntry[]   // object → [object]
  ```
- `wfrpLoreAttribute`: для кожного запису `levels = perSl ? Math.max(1, Math.floor(sl / perSl)) : levels ?? 1`; `rounds` — число або формула (той самий оцінювач формул, що й `duration.rounds.formula` у `grant-ability.ts`, змінні від заклинателя) → `applyWfrpConditionTo({ …, rounds })` (`SystemConditionApply.rounds` уже є).
- `endTest`: спершу перевірити, чи стани WFRP мають кінцеві тести за раунд (`systems/wfrp/rules/conditions/`). Якщо мають — записати ключ на запис стану й кидати його в наявному хуку замість канонічного. Якщо ні — **не реалізовувати**: поле лишається в схемі, рядки з ним — PARTIAL `MC-ENDTEST`, а сам факт записати в STATUS.

- [ ] **Step 1: тести (падають):** масив із 2 станів → обидва застосовані; `perSl: 2` при sl 5 → 2 рівні, при sl 0 → 1 (Фокус 5); `rounds: 3` → стан зникає після 3 раундів; `rounds: {formula:'wpb'}` → WPB заклинателя; об'єкт (старий формат) → як раніше; `attributesOf` round-trip через `read.ts` parse/serialize для об'єкта і для масиву (Фокус 4).
- [ ] **Step 2:** FAIL. **Step 3:** реалізація. **Step 4:** PASS + `pnpm test:related lib/utils/spells/model/schema.ts`.
- [ ] **Step 5:** commit `feat(wfrp): lore attribute as a list of conditions with levels/perSl/rounds`.

### Task 4: `wfrpFortune` + валідатори Grim

**Files:**
- Modify: `systems/wfrp/rules/ability-effects.ts`, `trait-kinds.ts`, `ability-effect-rows.ts`, i18n; `systems/wfrp/rules/slots.ts` (`fortuneTemp` у `WfrpParticipantState` + парсер ~L238), `systems/wfrp/rules/magic/cast-test/index.ts` (`casterUpdate`), `systems/wfrp/rules/turn/round-order.ts` (expiry), `systems/wfrp/rules/redact.ts` (приховати `fortuneTemp` як `fortune`)
- Modify: `scripts/templates/systems/wfrp/spells.ts` (`SPELL_KEYS` + `resolution`, перевірка `systemTest`: test ∈ `WFRP_TEST_KEYS`, difficulty ∈ `DIFFICULTY_SL`; support-вид `fortune`; `grantIssues` пускає `wfrpCastMod` через `WfrpCastModSchema.safeParse`; attribute-масив — кожен condition ∈ `WFRP_CONDITION_KEYS`, крім unconscious/surprised), `scripts/templates/systems/wfrp/validate.ts` (таланти: `wfrpCastMod` дозволено)
- Test: `systems/wfrp/rules/magic/__tests__/fortune-spell.test.ts`, `scripts/templates/grim-d100/__tests__/p6c-validators.test.ts`

**Interfaces:**
- Produces:
  ```ts
  WfrpFortuneSchema = z.strictObject({ kind: z.literal('wfrpFortune'), pool: z.enum(['fortune','fate']),
    gain: z.number().int().min(1).max(5), perSl: z.number().int().min(1).max(6).optional(),
    rounds: z.union([z.number().int().min(1).max(100), z.object({ formula: z.string().max(40) })]).optional() });
  // WfrpParticipantState
  fortuneTemp?: { pool: 'fortune' | 'fate'; n: number; untilRound: number }[];
  ```
- У `wfrpCastTest`: за успіху й наявності `wfrpFortune` серед `spell.spellEffects` → `n = gain + (perSl ? floor(sl / perSl) : 0)`, `pool += n`, і за наявності `rounds` — запис у `fortuneTemp`. Рядок редактора — `static: false`, `apply` — no-op (як у решти WFRP-рядків), без подвійного застосування.
- `wfrpRoundOrder`: записи з `untilRound <= round` знімаються, `pool -= min(n, pool)` (витрачене не віднімається вдруге, не < 0 — Фокус 3).

- [ ] **Step 1: тести (падають):** Omen Glance (`gain 1, perSl 2`) при SL 4 → Fortune +3; через `rounds` раундів → назад; витратив 2 з 3 → після expiry Fortune = max(0, …), без від'ємних; `pool:'fate'` за `fortunePools==='split'` → Fate +1; провал касту → без змін. Валідатори: спел зі `systemTest {test:'cool', difficulty:'challenging'}` — ок; `test:'bogus'` — помилка; grant з `wfrpCastMod` — ок; attribute-масив з `unconscious` — помилка; талант з `wfrpCastMod dispel` — ок.
- [ ] **Step 2:** FAIL. **Step 3:** реалізація. **Step 4:** PASS + `pnpm test:run scripts/templates/grim-d100/__tests__/`.
- [ ] **Step 5:** commit `feat(wfrp): wfrpFortune spells with temporary pool; grim validators for 6c`.

### Task 5: дані Grim + метрика

**Files:** `data/templates/grim-d100/spells.json`, `data/templates/grim-d100/feats.json` (Spell Ward), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, `docs/STATUS.md`

- [ ] **Step 1:** RT (13): `resolution: systemTest` (+ `attribute`/ефекти на провал). honeyed-surrender і warping-coil — `attribute[].endTest` (якщо Task 3 його реалізував, інакше PARTIAL `MC-ENDTEST`). rend-the-veil і unmake-minor-fiend — `opposed`. Наративні наслідки (honest-tongue, truth-bind, slip-grip, threshold-line) — тест є, але наслідок — note → PARTIAL `NARR`.
- [ ] **Step 2:** SD (4): ribbon-guard — self grant `wfrpCastMod dispel` (sl фіксований; WPB-масштаб → PARTIAL `SD-SCALE`); spellward-shout — self grant `wfrpCastMod incoming −2, target allAllies` (PARTIAL `SD-RANGE`); Spell Ward (талант) — `wfrpCastMod incoming`; shame-ward-boon — PARTIAL.
- [ ] **Step 3:** FP (6): loaded-fate, omen-glance, omen-reading, omen-of-ruin — `wfrpFortune`; fickle-omen, ill-starred-mark — без змін, PARTIAL/NONE з оновленими `keys`.
- [ ] **Step 4:** MC (25): мультистани й тривалість — масив `attribute`. Зняття станів і лікування + стан — лише якщо вже є ефект зняття WFRP-стану (`grep removeCondition systems/wfrp`); інакше вердикт не змінювати.
- [ ] **Step 5:** `pnpm exec tsx scripts/templates/... validate` (команда валідації пакета Grim — та сама, що в 6b) → 0 помилок; `pnpm content:coverage --template grim-d100` → записати до/після (база: спели 48/55/149) у STATUS; FULL — лише з вердиктом у `verdicts.json`.
- [ ] **Step 6:** commit `data(grim): 6c magic rows — systemTest, cast mods, fortune, attribute lists`.

### Завершення (контролер, не агент)

- [ ] Один `pnpm test:run`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`; `pnpm cycles`; `pnpm lint:dirs --changed main`.
- [ ] Одне Opus-рев'ю всієї гілки → виправлення → `/simplify` (1 агент).
- [ ] `docs/architecture/abilities.md` (`wfrpCastMod`, `wfrpFortune`), `docs/architecture/battle.md` (`systemTest`, `resistTest`, attribute-список), `docs/STATUS.md`.
- [ ] Merge — лише після «так», у тимчасовому worktree; `git mv` spec Ч6 + плани Ч6 (`2026-12-02-…p6…`, цей) у `docs/archive/superpowers/`; без push.

# Покриття здібностей 11a — ядро механік заклинань Grim — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`. Агенти (Sonnet): лише точкові тести (`pnpm test:run <file>` / `pnpm test:related <files>`) і `pnpm exec eslint --fix <touched>`. Заборонено: повний `test:run`, `git stash/reset/checkout/clean` і рев'ю після кожної задачі. Коміт — наприкінці кожної задачі, з email `silentfox@databet.space`. Робота лише в `../dnd-tracker-p11a` (гілка 11a-1 — `feat/ability-coverage-p11a`; гілка 11a-2 — за рішенням §8.4 спеки). Фінальні гейти (повний `test:run`, `tsc`, `cycles`, ратчети, lint) запускає контролер.

**Goal:** заклинання Grim d100 отримують механіки зі звіту-перерахунку: значення «при касті» з `sl`, тривалість аркуша формулою, overcast молитов, зняття станів, ширші гранти (укус, імунітет, аура Distracting, ворожий грант), записи attribute v2 (11a-1); крити, хвороби й порча, тести системи в зонах і при русі, глобальні тест-моди, дрібні WFRP-ефекти, одноразові перекидання (11a-2).

**Architecture:** без міграції. Ядро отримує нейтральні точки: `CastValue` + `freezeCastValues`, `CastExtension.rangeAddFt/durationAddRounds`, `cast.effects`/`cast.woundedIds` у хуку `attribute`, `RuleSystemTraits.grantedAttacks?`, `ZoneTrigger.systemTest`, `systemServer.utilityCast?`, `sheetEffect` з формулою та статичними системними модифікаторами, поля `AttributeEntrySchema`. Усе WFRP-специфічне — у `systems/wfrp`: схеми `wfrp*`, рядки реєстру, читачі й стан `conditionRules`/`wfrpPending`.

**Spec:** `docs/superpowers/specs/2026-12-05-ability-coverage-p11a-grim-spells-design.md` (рішення, схеми, таблиця перевикористання). **Вхід:** `docs/superpowers/research/2026-12-05-p11a-grim-spells-recount.md` (рядки, канон, сторінки). Зразок формату — `docs/archive/superpowers/plans/2026-12-04-ability-coverage-p10d-systems.md`.

## Global Constraints

- **Міграцій немає.** Якщо виконавець вважає, що без неї не обійтися, він зупиняється й питає контролера.
- **Ядро не називає систем.** Жодних `'wfrp'`, `kind ===`, імпортів `@/systems/*` поза згенерованими коренями. Ратчети `system-imports-exempt`, `system-literals-exempt`, `i18n-exempt` і `cyrillic-comments` лише зменшуються.
- **Новий тип ефекту** = Zod-схема + рядок реєстру (`ability-effect-rows.ts`: поля, підсумок) + редактор (поля реєстру, `FieldMeta`) + ключі i18n у `messages/uk` і `messages/en` + текст підсумку. Для spell-only ефектів ядра текст іде в `describe-spell-only.ts`.
- **Бій:** нових бойових маршрутів немає. Учасники змінюються лише в наявних пайплайнах (`runBattleMutation`), відповіді — дельти.
- **Ліміт розміру** (`ratchets/file-size-exempt.json`, лише зменшується): `lib/utils/spells/model/schema.ts` (811) зменшується (T6 виносить attribute-схему). `lib/utils/abilities/schema/effects.ts` (831), `collect-modifiers.ts` (519), `lib/utils/battle/turn/turn-start.ts` (635), `registry/effects/index.ts` (838) не ростуть. Нові файли тримаються в межах 500 рядків. `systems/wfrp/rules/slots.ts` (460): нові поля стану й читачі йдуть у `systems/wfrp/rules/magic/spell-state.ts`. Нове значення ліміту записується через `pnpm ratchet:file-size --write`.
- **JSON-поля** необов'язкові й зворотно сумісні: старі заклинання, запити касту й записи аркуша поводяться як раніше.
- **Помилки WFRP** — у `WFRP_ERRORS`, не в `api-errors.ts`. Кирилиця — лише в `messages/uk` і даних шаблону. Коментарі англійською й мінімальні.
- **Гейти i18n/асистента:** нові ключі на сторінках → `lib/i18n/test/route-budgets.ts`/`route-scope-allow.ts` (бюджет піднімати лише до виміру). Новий HTTP-маршрут (лише Task 10) → `lib/server/assistant/__tests__/helpers/coverage.ts`.
- Валідатор пакета — `scripts/templates/systems/wfrp/spells.ts` (792). Нові перевірки йдуть у сусідній `spells-grants.ts`/`spells-attribute.ts`, щоб файл не переріс 800.

## Review Focus

1. `{cast}` заморожується лише в гранті заклинання й лише від кастера. `{formula}` у тривалостях гранту рахується як раніше (від кастера при касті, від носія під час дії).
2. Overcast молитов: без оголошення (`prayer` відсутній) цілі й дальність такі самі, як до змін; дотик + 2 кроки range = 12 ярдів; `self` не розширюється; бюджет `⌊SL/2⌋` ріжеться в порядку оголошення.
3. `wfrpCleanse` не знімає стан з `lock`. `'any'` ніколи не знімає `unconscious`. Зняття з кастера (`self`) не залежить від того, чи кастер серед цілей.
4. Наданий укус з'являється в `attacks` носія й зникає разом з ефектом. Редакція для гравців не показує чужих гранованих атак більше, ніж зараз.
5. `conditionRules` стирається разом зі станом. `then` спрацьовує рівно один раз і лише після закінчення `rounds`.
6. Порча й хвороби з бою потрапляють у чергу й ніколи не пишуть лист під час бою. `pending.settle` іде через наявний `grantCorruption` з тестом.
7. Тест у зоні без `resistTest` у системі не стріляє (d20-кампанія з `systemTest` у зоні не падає).

---

## 11a-1 (сесія 1)

Рядки, що стають FULL у 11a-1 (57):
- **E-J (20, P→F):** age-mask, borrowed-face, borrowed-mask, dreamless-cup, dry-cloak, fading-memory, fang-and-feather-speech, frost-pelt, haunted-hearth, hearth-cheer, larder-keeping, last-whisper, loam-meal, lost-flock-sight, plain-veil, reforge-edge, thought-slip, warding-knot, weight-shift, witness-aura.
- **E-E (11):** 10 `*-boon` OVERCAST (clear-head, deft-fingers, hallowed-edge, iron-hide, keen-hand, light-foot, silver-tongue, stout-heart, strong-arm, sure-aim) P→F; quick-wits-boon N→F.
- **E-B (6):** pale-mending, sear-seal, vital-siphon, mending-surge (з E-C) P→F; rallying-embers, shrug-it-off-boon (з E-E) N→F.
- **E-C (6, N→F):** cinder-mantle, fang-gift, flicker-wreath, mirage-swirl, radiant-zeal (з E-B), conjured-edge.
- **E-D (5, P→F):** dread-mantle, menace-mantle, dusk-shroud, ribbon-guard, frostbite-bolt.
- **E-A (4):** honeyed-surrender, brine-lungs, binding-wrap P→F; drowse-touch N→F.
- **Дані/вердикт (5, P→F):** light-fingers-boon, owl-counsel, stalker-pelt, claw-bloom, owl-eyes.

N→P (10): soothing-hush, cradle-relief, brow-blaze, hate-the-wicked, overhead-bastion, static-cage, betrayal-whisper, reaper-blade, monk-fortitude, pain-turned-sweet. N→NARRATIVE (3): held-breath-boon, honest-heart-boon, unswayed-judge. Дані точніші, вердикт PARTIAL лишається: lattice-snare, howling-skull, murk-bank, falling-star, carrion-cloud, cleansing-burn, feral-surge, throttling-dark, beastsense, hush-field, charged-draught.

**Очікувано після 11a-1:** FULL/PARTIAL/NONE/NARR 59/105/59/29 → **116/68/36/32** (FULL 52,7 %, F+P 83,6 %).

### Task 1: ядро — `CastValue`, `freezeCastValues`, `sl`; поля WFRP приймають значення «при касті» (E-D)

**Files:** Create `lib/utils/abilities/schema/cast-value.ts`, `lib/utils/abilities/engine/core/cast-values.ts`. Modify `lib/utils/battle/kit/index.ts` (експорт), `lib/utils/battle/spell/cast/grant-ability.ts` (+ місце виклику `applyGrantAbilities`: передати `castSl: state.castMargin`), `lib/utils/abilities/registry/effects/system-row.ts` / тип `FieldMeta` (`input: 'castValue'`), віджет поля в редакторі ефектів (поруч із віджетом `flat`), `systems/wfrp/rules/ability-effects.ts` (поля з §2.1 спеки), `systems/wfrp/rules/ability-effect-rows.ts` (`input: 'castValue'` для цих полів), читачі цих полів (`traits/read.ts`, `unit-build.ts` armour/ward, `traits/fear.ts`, `magic/cast-mod.ts`, `percentile/test-bonus.ts`, `equipment/weapon-refs`/`weaponRefsOf` для `damage`) через `castValueOr`, `scripts/templates/systems/wfrp/spells.ts` (+ новий `spells-grants.ts`): `{cast}` лише в гранті заклинання, `messages/{uk,en}` (підказка віджета). Tests: `engine/core/__tests__/cast-values.test.ts`, `spell/__tests__/grant-ability.test.ts`, `systems/wfrp/rules/__tests__` (схеми й читачі), `scripts/templates/systems/wfrp/__tests__/spells.test.ts`.

**Produces:**
- `CastValueSchema`, `type CastValue = number | { cast: string }`; `isCastValue(v): v is { cast: string }`.
- `castFormulaContext(caster: BattleParticipant, sl: number): Record<string, number>`.
- `freezeCastValues<T>(value: T, ctx: Record<string, number>): T` — глибоко, повертає ту саму посилку, якщо `{cast}` немає (дешево для d20).
- `castValueOr(v: CastValue, bearer: BattleParticipant, clampTo?: [min, max]): number` — WFRP-читачі.
- `GrantAbilityInput.castSl?: number`. Заморожуються `effect.ability.effects` і `effect.modifiers`.
- Валідація формули `{cast}`: синтаксис + змінні `variableNamesOf(composition)` ∪ `{'sl'}` (перевикористати валідатор `orFormula`/`flat`).

- [ ] Тести `cast-values`: `{cast:'wpb'}` з WPB 4 → 4; `{cast:'1+floor(sl/2)'}`, sl 5 → 3; вкладений масив/об'єкт → замінено всюди; `{formula:'wpb'}` не чіпається; об'єкт з `cast` і ще одним ключем не чіпається; без `{cast}` → та сама посилка (`toBe`); зламана формула → 0 (не NaN).
- [ ] Тести гранту: dusk-shroud на союзника з WPB кастера 4, союзника 2 → `wfrpArmour` 4 у гранті; `wfrpPsychology {cast:'1+floor(sl/2)'}` при SL 4 → 3; `duration.rounds: {formula:'wpb'}` → як раніше; d20-грант без `{cast}` байт-у-байт той самий.
- [ ] Тести WFRP: схема приймає `wfrpArmour.head: {cast:'wpb'}`; `wfrpCastMod.sl: {cast:'wpb'}` після заморожування 0 → ефект не діє (без помилки), 9 → клемп 6; незаморожений `{cast}` у таланті читається від носія з sl=0.
- [ ] Валідатор: `{cast}` у гранті → OK; `{cast}` у верхньорівневому `modifyStat` → issue; `{cast:'foo'}` (невідома змінна) → issue.
- [ ] `pnpm test:related <touched>` → PASS. `pnpm cycles` чистий. Коміт `feat(p11a): cast-time values and sl in spell grants`.

### Task 2: `sheetEffect` — тривалість формулою, раунди, системні статичні модифікатори (E-J)

**Files:** Modify `lib/utils/spells/model/utility-effects.ts`, `lib/utils/characters/sheet-effects/schema.ts`, `lib/utils/characters/sheet-effects/to-active.ts`, `lib/utils/battle/spell/cast/utility.ts`, `lib/server/characters/core/utility-cast-handler.ts`, `types/battle.ts` (`abilityEffects?: (StaticEffect | SystemEffect)[]` + точкові касти там, де тип звужувався), `components/spells/form/effects/editors/SheetEffectEditor.tsx` (+ хук стану, якщо логіка нетривіальна), `lib/utils/abilities/registry/effects/describe-spell-only.ts` (підсумок: «WPB годин»), `messages/{uk,en}` (одиниця `round`, формула). Tests: `lib/utils/battle/spell/__tests__/utility-effects.test.ts`, `lib/utils/characters/sheet-effects/__tests__`, тест `utility-cast-handler`, тест редактора, `systems/wfrp/rules/sheet-test/__tests__`.

**Produces:**
- `SheetDurationSchema = { amount: number(1..99) | { formula }, unit: 'round'|'minute'|'hour'|'day' }`.
- `SheetModifierSchema = z.union([StaticEffectSchema, ...SYSTEM_EFFECT_SCHEMAS]).refine(isStaticEffect)` (ключ `spellEditor.validation.sheetModifierStatic`).
- `sheetDuration(sheet, caster, sl): { rounds: number; minutes: number }` — одна чиста функція для бою й поза боєм (amount з `castFormulaContext`, клемп 1..99; `round` → minutes `ceil(n / ROUNDS_PER_MINUTE)`).

- [ ] Тести: `{amount:{formula:'wpb'}, unit:'hour'}`, WPB 3 → 180 хв; `{amount:{formula:'fb'}, unit:'round'}`, FB 4 → 4 раунди в бою, 1 хв поза боєм; формула → 0 або 150 → клемп 1/99; число як раніше.
- [ ] Тести модифікаторів: `wfrpTestMod {test:'animal-care', sl:2}` у `modifiers` проходить схему; `wfrpAttack` (не static) → помилка; запис аркуша з `wfrpTestMod` → `sheetActiveEffects` → `wfrpTestBonus` дає +2 SL на тесті листа (sheet-test) і в бою.
- [ ] Обробник поза боєм: `expiresAt = gameMinutes + minutes` для формули (WPB кастера). Старий запис без формули → як раніше.
- [ ] Редактор: перемикач число/формула, одиниця «раунд»; додавання `wfrpTestMod` у модифікатори (вибір із статичних системних рядків композиції).
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11a): sheet effect formula durations and system modifiers`.

### Task 3: overcast молитов застосовується (E-E)

**Files:** Modify `lib/utils/rules/systems/types-magic.ts` (`CastExtension.rangeAddFt?`, `durationAddRounds?`), `lib/utils/battle/spell/cast/extension.ts` (`withDuration` + дальність), `lib/utils/battle/spell/targeting/resolve.ts` (дальність з `rangeAddFt`, зокрема для дотику), `systems/wfrp/rules/percentile/fortune.ts` (`FortuneInput.prayer?`, читач), `systems/wfrp/rules/magic/prayer-overcast.ts` (`prayerExtension`, `prayerDeclared`), `systems/wfrp/rules/magic/cast-test/targets.ts` (`wfrpDeclaredExtension` для молитов), `systems/wfrp/rules/magic/cast-test/index.ts` (`extension` для молитов), `systems/wfrp/ui/battle/CastTestBody.tsx` + `fortune-controls.ts` (лічильники за вимірами `BLESSING_OVERCAST`), `messages/{uk,en}/battleWfrp*.json` (за наявними ключами `blessings.*`). Tests: `systems/wfrp/rules/magic/__tests__/prayer-overcast.test.ts`, `cast-test` тести, `lib/utils/battle/spell/__tests__/extension*.test.ts`, тест `targeting/resolve`, тест `CastTestBody`.

**Produces:**
- `prayerDeclared(kind, prayer, targeting): CastExtension | undefined` — blessing: `rangeAddFt = 18·n.rangeYards`, `extraTargets = n.targets`, `durationAddRounds = 6·n.durationRounds`; miracle: `rangeMul = 1 + n.rangeYards`, `extraTargets = n.targets · maxTargets`, `durationMul = 1 + n.durationRounds`; без range/targets для `self`, без range для miracle без `range`.
- `prayerExtension(kind, steps, input: FortuneInput | undefined, targeting): CastExtension | undefined` — бюджет `steps` ріжеться в порядку targets → range → duration. Без `prayer` усі кроки йдуть в `blessing ?? 'rangeYards'` (сумісно).
- `wfrpCastTest` повертає `extension` для `canon && prayer && steps > 0`.

- [ ] Тести: blessing дотик (`range 5`), SL 4, `prayer {rangeYards:2}` → `rangeAddFt 36` → ціль за 30 фт приймається; blessing 18 фт, `prayer {targets:1}`, SL 2 → 2 цілі, SL 1 → друга ціль відкидається (`extensionDropped`); iron-hide-boon `prayer {durationRounds:1}`, SL 3 → 12 раундів; miracle `range 30, maxTargets 1`, `{targets:2}`, SL 4 → +2 цілі; miracle `self` → без розширення; без `prayer` і без `blessing` (старий запит) → цілі як до змін, тривалість не змінюється, якщо SL < 2.
- [ ] Ядро: `rangeAddFt` додається до дотику й до числової дальності; `durationAddRounds` клемпиться `MAX_DURATION_ROUNDS`; arcane-розширення без змін (регресія наявних тестів `extension`).
- [ ] UI: молитва показує 3 лічильники, сума не обмежена до кидка (обрізає сервер); arcane-контроли без змін.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11a): apply blessing and miracle overcast`.

### Task 4: `wfrpCleanse` і вхід системних spell-ефектів у хук `attribute` (E-B)

**Files:** Modify `lib/utils/rules/systems/types-magic.ts` (`attribute(…, cast?: { sl?, casterId?, rng?, effects?, woundedIds? })`), `lib/utils/battle/spell/cast/cast-test.ts` (`applyCastAttribute` передає `effects` і `woundedIds`; перевірити, що хук викликається й для heal/support-заклинань з `magic`), `systems/wfrp/rules/ability-effects.ts` (`WfrpCleanseSchema`), Create `systems/wfrp/rules/magic/cleanse.ts`, Modify `systems/wfrp/rules/magic/attribute.ts` (виклик cleanse після станів), `ability-effect-rows.ts` (рядок, `pickable` лише для spell-контексту — за прецедентом `wfrpFortune`), `scripts/templates/systems/wfrp/spells.ts`/`spells-grants.ts` (`supportKindOf` → `'cleanse'`, цілі, сумісність з `heal`/`grantAbility`), `messages/{uk,en}` (рядок реєстру, підсумок, журнал `battleWfrp.log.cleansed`). Tests: `systems/wfrp/rules/magic/__tests__/cleanse.test.ts`, `attribute` тест, `spell/__tests__` (інтеграція heal + cleanse), `spells.test.ts`.

**Produces:**
- `WfrpCleanseSchema` (форма — спека §2.4).
- `applyWfrpCleanse(ps, effect, { casterId, targetIds, sl, round }): SystemConditionResult` — `reduceWfrpCondition` за ключами; `'any'` = найвищий рівень, крім `unconscious`; `'psychology'` = `broken` + ефекти страху/жаху (`removeEffects`); пропускає стани з `conditionRules[key].lock` (з'являться в T6, тут читач повертає `false`).

- [ ] Тести: pale-mending (fatigued 1 + stunned 1) на цілі з fatigued 2, stunned 1 → fatigued 1, stunned 0; sear-seal `bleeding 'all'` з bleeding 3 → 0 + heal спрацював; vital-siphon `target:'self'` → кастер втратив fatigued, ціль ні; rallying-embers на союзній області → усі цілі без broken/fatigued; `'any'` на цілі з prone 1, bleeding 2, unconscious → знято 1 bleeding; `perSl: 2`, SL 4, levels 1 → 3 рівні; провалений каст → нічого.
- [ ] Валідатор: cleanse без тривалості → OK; з `duration` → issue; цілі `enemy` → issue; cleanse + `heal` → OK; cleanse + `grantAbility` → OK.
- [ ] d20-каст (хук `attribute` d20/noMagic) з `effects` у `cast` → без змін.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11a): wfrp condition cleanse spell effect`.

### Task 5: ширші гранти — валідатор, наданий укус, імунітет, Ward `vs`, аура Distracting (E-C)

**Files:** `scripts/templates/systems/wfrp/spells-grants.ts` (`GRANT_TRAIT_KINDS` += `wfrpRegenerate`, `wfrpAttack`; `flag conditionImmunity`; ворожий грант без attribute; `chooseOne` з опціями `grantAbility`), `lib/utils/rules/systems/types.ts` (`RuleSystemTraits.grantedAttacks?`), `lib/utils/battle/spell/cast/grant-ability.ts` (`grantedAttacks` + `syncGrantedAttacks`), Create `systems/wfrp/rules/traits/attack-profile.ts` (винос `attackProfile` з `unit-build.ts`) і `traits/granted-attacks.ts`, Modify `systems/wfrp/rules/traits/index.ts`, `systems/wfrp/rules/conditions/apply.ts` (імунітет у `applyWfrpCondition`/`applyWfrpConditionTo`, рядок `battleWfrp.log.immune`), `ability-effects.ts` (`wfrpWard.vs?`, `wfrpTestMod.test` приймає `'*'`, `target?`, `rangeFt?`), читач ward (`combat/mitigate.ts` або місце кидка ward), `percentile/test-bonus.ts` (`'*'`, фільтр за дальністю через `ownerId` + `footprintDistance`, аури без накопичення), рядки реєстру й i18n. Tests: `spells.test.ts`, `spell/__tests__/grant-ability.test.ts`, `systems/wfrp/rules/traits/__tests__`, `conditions/__tests__/apply*.test.ts`, `percentile/__tests__/test-bonus.test.ts`, тест ward.

**Produces:**
- `grantedAttacks?(abilities: readonly ResolvedAbility[], holder: BattleParticipant, rules?: Ruleset): ExtractedAttack[]`. WFRP-версія = `wfrpAttack` із гранту через `attackProfile` + `wfrpAttackFromProfile`, id `granted:<timedKey>:<i>`.
- `wfrpWard.vs?: { magical?: true; ranged?: true }`; `wfrpTestMod.target?: 'self'|'allAllies'|'allEnemies'`, `rangeFt?: number | CastValue`.
- `testKeyMatches('*', ref) === true`.

- [ ] Тести гранту укусу: fang-gift на кастера → в `attacks` з'явилась атака `granted:*` (шкода SB+N, `magical` з `wfrpWeaponQuality`), ефект скінчився → атаки немає; d20 без хука → `grantedAttacks` не пишеться.
- [ ] Імунітет: cinder-mantle (`conditionImmunity ['ablaze']`) → `applyWfrpCondition ablaze` не накладає, рядок `immune`; `'all'` блокує будь-який стан WFRP; без прапорця — як раніше.
- [ ] Ward: `vs.magical` — шкода заклинання → кидок ward; удар звичайним мечем → без ward; без `vs` → як раніше.
- [ ] Аура: flicker-wreath (`wfrpTestMod {test:'*', sl:-2, target:'allEnemies', rangeFt:{cast:'tb*3'}}`), ворог у межах TB ярдів → −2 SL на тест WS і на тест Cool; ворог далі → 0; два джерела Distracting → −2, а не −4; союзник → 0.
- [ ] Валідатор: snapped-laces-hex (грант на `enemy`, без attribute) → OK; ворожий грант + attribute → issue; conjured-edge `chooseOne` з трьома грантами `wfrpWeaponQuality` → OK; `chooseOne` з `heal` → issue; mending-surge (`wfrpRegenerate` у гранті) → OK.
- [ ] Ліміт: `unit-build.ts` не росте. `pnpm cycles` чистий. `pnpm test:related` → PASS. Коміт `feat(p11a): wider wfrp spell grants`.

### Task 6: записи `attribute` v2 (E-A)

**Files:** Create `lib/utils/spells/model/attribute-schema.ts` (`AttributeEntrySchema` переїжджає, нові поля зі спеки §2.6; `schema.ts` імпортує), Create `systems/wfrp/rules/magic/spell-state.ts` (`conditionRules`, читач; підключити в `slots.ts` одним рядком), Modify `systems/wfrp/rules/magic/attribute.ts` (`resist`, `strength`, `ifState`, `breakOnDamage`, запис `conditionRules`), `conditions/end-test.ts` (override `endTest`, `lock`), `conditions/apply.ts` (`reduceWfrpCondition` стирає правило, коли стан зникає; поважає `lock` для зовнішнього зняття), `conditions/tick.ts` (`roundTest` на початку ходу; `then` після закінчення), хук кінця ходу WFRP (`roundTest.at: 'roundEnd'`), `magic/cleanse.ts` (`lock`), `scripts/templates/systems/wfrp/spells-attribute.ts` (новий; ключі, тести, складності, `swap: 'unconscious'`), `systems/wfrp/ui/spells/AttributeRows.tsx` (блок «Розширено»; логіку стану — в хук, якщо нетривіальна), `messages/{uk,en}`. Tests: `systems/wfrp/rules/magic/__tests__/attribute*.test.ts`, `conditions/__tests__/{end-test,tick}.test.ts`, `spells.test.ts`, `systems/wfrp/ui/spells/__tests__/SpellMagicFields.test.tsx`.

**Produces:**
- `AttributeEntrySchema` += `lock`, `roundTest`, `resist`, `then`, `strength`, `ifState`, `breakOnDamage` (`endTest` уже є).
- `WfrpConditionRule = { endTest?: string; lock?: true; roundTest?: …; then?: …; untilRound?: number }`, `conditionRulesOf(p)`, `withConditionRule(p, key, rule | undefined)`.
- `woundedIds` з T4 використовується для `resist.when: 'wounded'`.

- [ ] honeyed-surrender: `roundTest {test:'endurance', at:'roundStart', onFail:'loseTurn'}` → на початку ходу провал (presetRoll 99) → хід пропущено (`wfrpSkippedTurn`), успіх → хід є; після `rounds` правило зникає.
- [ ] endTest: lattice-snare `stunned` з `endTest:'int', lock` → тест кінця кидає Int (а не канонічний тест stunned); успіх знімає всі рівні; `wfrpCleanse stunned` не знімає; кінець `rounds` знімає.
- [ ] brine-lungs: `fatigued` на FB раундів + `then {condition:'stunned'}` → після закінчення носій має stunned 1 рівно один раз; зняття тестом чи cleanse до кінця → `then` не спрацьовує.
- [ ] binding-wrap: `entangled` + `strength {formula:'wp'}`, WP кастера 45 → `entangledStrength 45`; end test проти сили — як у наявному коді.
- [ ] drowse-touch: ціль без prone → prone; ціль у prone → unconscious-маркери (SKIP_ACTION, IMMOBILIZED), статус ACTIVE, `breakOnDamage` → шкода знімає.
- [ ] howling-skull: `resist {test:'cool', when:'wounded'}` — ціль без шкоди тест не кидає й не отримує стан; поранена провалила → broken; пройшла → нічого.
- [ ] Старі заклинання з `{condition, levels, rounds}` і `endTest` без `lock` → стан накладається як раніше. Новий endTest діє (honeyed-surrender раніше ігнорував його — свідома зміна).
- [ ] Валідатор: `swap: 'unconscious'` → OK; `condition: 'unconscious'` → issue; `roundTest.test: 'foo'` → issue.
- [ ] `wc -l lib/utils/spells/model/schema.ts` < 811, exempt оновлено вниз. `pnpm test:related` → PASS. Коміт `feat(p11a): attribute entries v2`.

### Task 7: дані 11a-1 — заклинання Grim

**Files:** `data/templates/grim-d100/spells.json` (+ `i18n/uk.json`, якщо змінюється текст опису). Канон — перерахунок §1 (сторінки) і `~/Work/wfrp-extract/out/wfrp5/`.

- [ ] E-J: 20 utility-рядків зі списку вище + beastsense, hush-field, charged-draught отримують `sheetEffect` з `duration {amount:{formula}, unit}` з таблиці §1.5 перерахунку (WPB → `wpb`, «WP хвилин» → `wp`, «Int хвилин» → `int`, «10−IB» → `10-ib`), модифікатори `wfrpTestMod` для fang-and-feather-speech (+2 animal-care, +2 charm-animal), hearth-cheer (+1 fel), warding-knot (+2 до опору магії й порчі — ключі тестів WFRP), `noSpellcasting` для plain-veil. Рядки з `askDm` зберігають його поруч.
- [ ] E-E: quick-wits-boon → native `modifyStat initiative +10, 6 раундів`, `targeting ally 18`. Перевірити, що 10 boons мають `duration.rounds: 6` і дальність 18/5.
- [ ] E-B: pale-mending, sear-seal, vital-siphon, rallying-embers (союзна область FB ярдів), shrug-it-off-boon (`'any'`, 1), mending-surge (`wfrpRegenerate` грант + cleanse bleeding/fatigued), radiant-zeal (cleanse broken + грант `conditionImmunity ['fear']` + `wfrpPsychology fear` на собі), soothing-hush (`'psychology'` all + note), cradle-relief (`'any'` 1, `maxTargets` FB).
- [ ] E-C: cinder-mantle, fang-gift, flicker-wreath, mirage-swirl, conjured-edge (`chooseOne`: ручна зброя / спис / меч, `wfrpWeaponQuality melee damage '4' set magical`), overhead-bastion/static-cage (`wfrpWard {vs}` + note), betrayal-whisper (ворожий грант `wfrpPassion animosity` + note), throttling-dark (ворожий `noSpellcasting`), lattice-snare (`lock`, `endTest:'int'`, ворожий `modifyStat speed`).
- [ ] E-D: dread-mantle (`wfrpPsychology terror {cast:'1+floor(sl/3)'}`), menace-mantle (fear те саме), dusk-shroud (`duration.rounds {formula:'wpb'}` — виправлення бага даних, AP `{cast:'wpb'}`, fear `{cast:'1+floor(sl/2)'}`), ribbon-guard (`wfrpCastMod.sl {cast:'wpb'}`), frostbite-bolt (`damage {cast:'sl'}`), brow-blaze (fear `{cast:'1+floor(sl/2)'}` + `wfrpCastMod outgoing +1` + `wfrpTestMod language:magick +1` → native, P).
- [ ] E-A: honeyed-surrender, drowse-touch (manual → native), brine-lungs, binding-wrap, howling-skull, murk-bank (attribute ×3).
- [ ] Лише дані: owl-counsel, stalker-pelt (`wfrpTestMod perception +1`, owl-counsel ще `intimidate +1`), claw-bloom (`damage '4', damageMode 'set'` + note про лазіння), owl-eyes (`{formula:'i*6'}`), hate-the-wicked (`wfrpPassion hatred {group}` на союзну область), reaper-blade (`damage {cast:'wpb+4'} set magical` + якості алебарди), monk-fortitude і pain-turned-sweet (`wfrpCreature painless`), falling-star (+prone), carrion-cloud (зона WPB раундів з blinded), cleansing-burn (`perSl: 1` + зона WPB раундів), feral-surge (+fear 1, +magical).
- [ ] `pnpm test:run scripts/templates/grim-d100/__tests__/real-data.test.ts scripts/templates/systems/wfrp/__tests__/spells.test.ts` → PASS. Коміт `feat(p11a): grim spell data for 11a-1`.

### Task 8: вердикти, метрика, whats-new

**Files:** `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (`grim-d100.spells`), `lib/onboarding/whats-new.ts` + `messages/{uk,en}/whatsNew.json` (запис `2026-12-05-grim-spells-core`: формули тривалості, overcast молитов, зняття станів).

- [ ] Вердикти зі списку 11a-1 вище: FULL з `keys: []`; N→P з точними ключами залишку (brow-blaze `WAR_LEADER`, hate-the-wicked `KILL_TRIGGER`, overhead-bastion `WARD_FROM_OUTSIDE`, static-cage `AP_MATERIAL`, betrayal-whisper `ADVANTAGE_PASS`, reaper-blade `UNDEAD_ADVANTAGE`, soothing-hush `SLEEP_MINUTES`, cradle-relief `CLEAN_BONUS`, monk-fortitude `IGNORE_COND_MODS`, pain-turned-sweet `CRIT_TAKEN`); NARRATIVE для held-breath-boon, honest-heart-boon, unswayed-judge; ключі решти PARTIAL оновлено (lattice-snare `IMM`, howling-skull `TB`, murk-bank `MOVE_TEST`, deck-heave `MOVE_TEST` замість `NARR`, beastsense `SENSE`, hush-field `ZONE_CAST_MOD`, charged-draught `CRIT`).
- [ ] `pnpm content:coverage --template grim-d100` → записати фактичні FULL/PARTIAL/NONE/NARR у звіт задачі. Очікувано 116/68/36/32. Розбіжність понад ±2 → перелік рядків, що розійшлися, з причиною.
- [ ] `pnpm test:run scripts/templates/systems/wfrp/__tests__/coverage.test.ts` і тести whats-new → PASS. Коміт `chore(p11a): grim spell verdicts and coverage for 11a-1`.

**Після 11a-1 (контролер):** гейти, одне Opus-рев'ю, `/simplify`, оновлення `docs/architecture/{abilities,battle,rule-systems}.md` і `docs/STATUS.md`, злиття за §8.4 спеки. Нова сесія для 11a-2.

---

## 11a-2 (сесія 2)

Рядки, що стають FULL у 11a-2 (19):
- **E-I (10):** warping-coil, mending-gleam, gentle-hands, rotten-stream, pain-turned-sweet (після 11a-1 — P) P→F; cleansed-slate, draw-the-poison, septic-bloom, merciful-tears, reprieve N→F.
- **E-H (2, P→F):** murk-bank, deck-heave. Ще plague-mist N→P.
- **E-G (3):** monk-fortitude P→F; calm-mind, snapped-laces-hex N→F.
- **E-K (2, P→F):** winter-glare, reaper-mien.
- **E-F (2, N→F):** second-chance-boon, cruel-cut-boon.

**Очікувано після 11a-2:** **135/59/26/32** (FULL 61,4 %, F+P 88,2 %).

### Task 9: крити, порча й хвороби в бою (E-I, бій)

**Files:** `systems/wfrp/rules/ability-effects.ts` (`wfrpCrit`, `wfrpCorruption`, `wfrpAilment`, `wfrpOnCritTaken`), Create `systems/wfrp/rules/magic/body-effects.ts` (виконання з хука `attribute`), `systems/wfrp/rules/magic/spell-state.ts` (`wfrpPending`, `stabilisedUntil`), `combat/critical.ts` (`stabilisedUntil` у `startDeathTimer`/`tickDeathTimer`; `healCritWounds`), `combat/crit-effect.ts` (`wfrpOnCritTaken` носія після криту), `magic/attribute.ts` + `lib/utils/spells/model/attribute-schema.ts` (`roundTest.onFail.corruption`), `rules/state-parts.ts` (`wfrpPersist` → `resources.wfrpPending`, злиття з наявною чергою), валідатор пакета, рядки реєстру, i18n. Tests: `magic/__tests__/body-effects.test.ts`, `combat/__tests__/critical.test.ts`, `crit-effect` тест, `state-parts` тест, `spells.test.ts`.

**Produces:** схеми зі спеки §2.7; `healCritWounds(p, n): BattleParticipant`; `WfrpPending = { corruption?: number; ailments?: { kind; op; label? }[] }` (≤ `AILMENTS_MAX`); `pendingOf(resources)`.

- [ ] merciful-tears `wfrpCrit heal count 1 perSl 2`, SL 4, ціль із critWounds 3 → 0, знято 3 найновіші крит-ефекти, ампутація лишилась; critWounds ≤ TB → `dyingRounds` знято.
- [ ] reprieve `stabilise rounds {formula:'fb'}` → `tickDeathTimer` повертає null до `stabilisedUntil`, потім таймер знову йде за правилом.
- [ ] warping-coil `roundTest {at:'roundEnd', onFail:{corruption:1}}` → провал → `wfrpPending.corruption 1`; бій завершився → `resources.wfrpPending.corruption 1` (через `wfrpPersist`), друга перемога додає, а не перезаписує.
- [ ] rotten-stream `wfrpAilment inflict disease when 'wounded' test endurance` → лише поранені кидають, провал → запис у чергу.
- [ ] pain-turned-sweet `wfrpOnCritTaken {test:'endurance', difficulty:'average', onFail:[{condition:'prone'}]}` → крит по носію, провал → prone + note у журналі.
- [ ] Лист під час бою не змінюється (жодного виклику `grantCorruption`). `pnpm test:related` → PASS. Коміт `feat(p11a2): crit, corruption and ailment spell effects in battle`.

### Task 10: черга на аркуші — `utilityCast`, `pending.settle`, `purgeCorruption` (E-I, аркуш)

**Files:** `lib/utils/rules/systems/types*.ts` (серверний хук `utilityCast?`) + `lib/server/systems/registry.ts`, якщо потрібно, `lib/server/characters/core/utility-cast-handler.ts` (виклик хука, злиття патчу ресурсів), Create `systems/wfrp/server/pending-handler.ts`, `systems/wfrp/server/operations/pending.ts` (`defineCharacterOperation` `pending.settle`), `systems/wfrp/server/routes.ts`, Create `systems/wfrp/rules/corruption/purge.ts`, `systems/wfrp/api/*` + `systems/wfrp/hooks/*` (клієнт → хук), UI блоку порчі (`systems/wfrp/ui/...` — компонент лише рендерить), `WFRP_ERRORS`, i18n, `lib/server/assistant/__tests__/helpers/coverage.ts`, `route-budgets.ts`. Tests: `corruption/__tests__/purge.test.ts`, `server/__tests__/pending-handler.test.ts`, тест `utility-cast-handler`, тест хука й блоку.

**Produces:** `purgeCorruption(state: CorruptionState, n: number): CorruptionState` (бал ≥ 0, мутації лишаються); `settlePending(characterId, …)` — у транзакції `lockCharacters`: порча > 0 → `grantCorruption` (manual, `reason: 'battle'`), < 0 → purge, хвороби → `downtime.ailments` add/cure, черга стирається; у бою → `WFRP_ERRORS.CORRUPTION_IN_BATTLE`.

- [ ] cleansed-slate поза боєм (utility або native з успіхом) → `resources.wfrpPending.corruption -2` при SL 2 (`perSl 2`); settle → бал порчі −2, не нижче 0.
- [ ] settle +1 → наявний шлях `grantCorruption` (тест порчі, мутація за порогом), черга порожня.
- [ ] septic-bloom → settle додає `festering` у `downtime.ailments`; gentle-hands `cure disease` → прибирає найстаріший `disease`; ліміт `AILMENTS_MAX` не перевищується.
- [ ] settle під час бою → 409; чужий гравець → 403; порожня черга → 200 без змін.
- [ ] d20-кампанія: `utilityCast` відсутній → обробник як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11a2): settle battle corruption and ailments on the sheet`.

### Task 11: тест системи в зонах і при русі (E-H)

**Files:** `lib/utils/spells/model/schema.ts` (`ZoneTriggerSchema.systemTest?` + refine «не разом із `save`»; файл не росте — за потреби винести `ZoneTriggerSchema` в `zone-schema.ts`), `lib/utils/battle/spell/zone-fire.ts`/`zone-triggers.ts` (виклик `magic.tested?.resistTest`), редактор тригера зони (поле тесту — лише коли система має `resistTest`), `lib/utils/spells/model/attribute-schema.ts` (`moveTest`), Create `systems/wfrp/rules/turn/move-test.ts` (`MoveHook`), `systems/wfrp/index.ts` (`actions.onMove`), i18n. Tests: `lib/utils/battle/spell/__tests__/zone-triggers.test.ts` (+ system test), `systems/wfrp/rules/turn/__tests__/move-test.test.ts`, тест мутації руху WFRP.

- [ ] Зона WFRP `onMove {perFeet:5, systemTest {test:'perception'}, effects:[applyCondition prone]}` → провал (preset) → prone; успіх → нічого; d20-кампанія з таким тригером → тригер не стріляє, рядок журналу, без винятку.
- [ ] deck-heave `moveTest {test:'athletics', onFail:{condition:'prone'}}` → рух носія: провал → `stopAt = start`, prone, рух витрачено; успіх → рух як звичайно; після закінчення стану тесту немає.
- [ ] plague-mist `anchoredZone onTurnStart systemTest {test:'endurance', difficulty:'hard'}` → провал → note/стан за даними.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11a2): system tests in zone triggers and on move`.

### Task 12: глобальні тест-моди й дрібні WFRP-ефекти (E-G + E-K)

**Files:** `systems/wfrp/rules/ability-effects.ts` (`wfrpNoFortune`, `wfrpIgnoreConditionMods`, `wfrpPsychology.ignoreImmunity`, `wfrpAdvantageDrain`), `conditions/test-mod.ts` (`selfTestMod`/`selfSlMod` пропускають внески станів за `scope`), шлях витрати Fortune (`percentile/fortune.ts` `spentFor`/валідація входу → помилка `WFRP_ERRORS.NO_FORTUNE`), `traits/fear.ts` (`ignoreImmunity`), `combat/momentum.ts` + хук початку раунду (`wfrpAdvantageDrain`), рядки реєстру, i18n. Tests: `conditions/__tests__/test-mod.test.ts`, `percentile/__tests__/fortune.test.ts`, `traits/__tests__/fear.test.ts`, `combat/__tests__/momentum.test.ts`.

- [ ] calm-mind `wfrpIgnoreConditionMods {scope:'mental'}` → stunned і broken не дають штрафу, fatigued дає; `'all'` → жоден стан.
- [ ] snapped-laces-hex (ворожий грант `wfrpTestMod {test:'*', sl:-1}` + `wfrpNoFortune`) → −1 SL на будь-якому тесті; спроба витратити Fortune → помилка, без витрати.
- [ ] reaper-mien `wfrpPsychology fear 1 ignoreImmunity ['undead']` → Undead кидає тест страху; без поля → імунний, як раніше.
- [ ] winter-glare `wfrpAdvantageDrain {rangeFt:{cast:'wpb*3'}}` → на початку раунду вороги в радіусі мають Advantage 0, поза радіусом — без змін.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11a2): global test mods and small wfrp spell effects`.

### Task 13: одноразові перекидання (E-F)

**Files:** `systems/wfrp/rules/ability-effects.ts` (`wfrpReroll`), Create `systems/wfrp/rules/percentile/free-reroll.ts` (`freeRerollOf(p, on)`, споживання через `consumeOnUse` гранту), виклики `applyFortune` (`magic/cast-test/roll.ts`, `sheet-test/index.ts`, `combat/resolve-attack/melee.ts`, `ranged.ts`), кидок крит-таблиці атакувальника (`combat/crit-table.ts` або місце виклику: `keepBetter`), рядок реєстру, i18n журналу. Tests: `percentile/__tests__/free-reroll.test.ts`, тести melee/ranged/cast/sheet-test, тест крит-таблиці.

- [ ] second-chance-boon: грант `wfrpReroll {on:'failedTest', mode:'reroll'}` → перший провалений тест (каст, тест листа, атака) перекидається безкоштовно, ефект знято; успішний тест ефект не витрачає; Fortune-перекидання поверх працює, як раніше.
- [ ] cruel-cut-boon `{on:'critInflicted', mode:'keepBetter'}` → крит носія: два кидки (preset 12, 87) → рядок 87; ефект знято.
- [ ] Без гранту → усі чотири шляхи байт-у-байт як раніше (регресія наявних тестів).
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11a2): one-shot rerolls`.

### Task 14: дані, вердикти й метрика 11a-2

**Files:** `data/templates/grim-d100/spells.json`, `verdicts.json`, whats-new (рядок, якщо є видима зміна — черга порчі на аркуші).

- [ ] Дані: warping-coil (`roundTest` + corruption), cleansed-slate (`wfrpCorruption -1 perSl 2`), mending-gleam (cleanse poisoned + `wfrpCorruption -1` з `test {test:'channelling', difficulty:'veryHard'}`), draw-the-poison (cleanse poisoned + `wfrpAilment cure disease` + шкода собі), gentle-hands (`chooseOne` heal / cure disease), rotten-stream, septic-bloom, merciful-tears, reprieve, pain-turned-sweet, murk-bank (зона `onMove`), deck-heave (`moveTest`), plague-mist, monk-fortitude (`wfrpIgnoreConditionMods all`), calm-mind (`sheetEffect` або native з `{formula:'int*6'}`), snapped-laces-hex, winter-glare, reaper-mien, second-chance-boon, cruel-cut-boon, charged-draught (`wfrpAilment cure` → лишається P, якщо бракує).
- [ ] Вердикти зі списку 11a-2. `pnpm content:coverage --template grim-d100` → записати числа. Очікувано 135/59/26/32; розбіжність понад ±2 → перелік рядків.
- [ ] Тести пакета й coverage → PASS. Коміт `chore(p11a2): grim spell data, verdicts and coverage for 11a-2`.

**Після 11a-2 (контролер):** гейти, Opus-рев'ю, `/simplify`, оновлення документації й STATUS, `git mv` спеки й плану в `docs/archive/superpowers/` у коміті злиття, деплой, публікація шаблону Grim, живий прогін (overcast молитов, грант укусу, черга порчі на аркуші).

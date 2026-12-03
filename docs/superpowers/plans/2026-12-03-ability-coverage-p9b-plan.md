# Покриття здібностей 9b — зброя й Grim — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`.

**Goal:** d20 `weaponOverride` (Shillelagh, Magic Weapon, True Strike), WFRP `wfrpWeaponQuality` (8 Grim WQ-заклинань), Grim-призови з бестіарію (`startCondition`, `endsWithCaster`) + дані й метрика.

**Architecture:** `weaponOverride` — spell-only ефект, значення заморожуються на касті в `ActiveEffect.weaponOverride`, читаються чистою `effectiveAttack`. `wfrpWeaponQuality` — WFRP системний ефект через `grantAbility`, читається при розв'язанні атаки через `weaponRefsOf`. Призов — наявний `summon` + два опційні поля, стан через `ruleSystemOf(rules).conditionSet.apply`.

**Tech Stack:** TypeScript strict, Zod, Vitest, next-intl.

**Spec:** `docs/superpowers/specs/2026-12-03-ability-coverage-p9-summon-transform-weapons.md`, розділ «9b».

**Гілка/worktree:** `feat/ability-coverage-p9b`, `../dnd-tracker-weapons` (від main `bbcbca17e`+).

## Global Constraints

- Ядро не називає систему (без `wfrp`/`d20` у `lib/**` поза ратчетами); WFRP-код лише в `systems/wfrp/`.
- Усі нові поля опційні; старі JSONB-рядки парсяться без змін; міграцій БД немає.
- i18n: тексти лише в `messages/{en,uk}/*.json`; кирилиця в коді заборонена; нові коментарі англійською, мінімальні.
- Шари: компоненти не викликають `fetch`/`@/lib/api`; імпорти через `@/`.
- Агентам **заборонено** `git stash/reset/checkout/clean`; запускати лише точкові тести (`pnpm test:run <file>` / `pnpm test:related <files>`), повний набір — ні.
- Перед звітом DONE агент проганяє ратчети: `pnpm test:run lib/__tests__/system-core-imports.test.ts lib/__tests__/ui-scale.test.ts lib/__tests__/scope-size.test.ts lib/__tests__/route-namespaces.test.ts` + openapi і statblock-guard (знайти файли: `ls lib/__tests__ | grep -iE "openapi|statblock"`), `pnpm cycles`, `pnpm exec tsc --noEmit -p .` лише якщо задача міняла типи (з `NODE_OPTIONS=--max-old-space-size=8192`).
- Шаблони не публікувати.

## Review Focus

1. Override на атаці, якої він не стосується (`appliesTo: melee` + лук; надана `granted:*` атака) — атака лишається незмінною. (Task 2)
2. Два одночасні override (Magic Weapon від союзника + Shillelagh) — детерміновано береться найновіший, бонуси не сумуються двічі. (Task 2)
3. Прев'ю атаки й серверний результат дають однаковий бонус/кубик (UI читає `battleData.attacks` напряму). (Task 2)
4. WFRP-якість з ефекту видно в захисті/зносі/hit-model, а не лише в `canonWeaponUse`; після кінця ефекту — зникає. (Task 4)
5. Призваний зі `startCondition` при невідомому для системи ключі — валідатор відхиляє, рантайм не падає. (Task 5)

---

### Task 1: `weaponOverride` — схема, обв'язка spell-only, каст

**Files:**
- Modify: `lib/utils/spells/model/schema.ts` (схема + `SPELL_ONLY_EFFECTS`, опція `chooseOne`)
- Modify: `types/battle.ts` (`ActiveEffect.weaponOverride?: WeaponOverrideState`, `BattleAttack.abilityOverride?: string`)
- Create: `lib/utils/battle/spell/cast/weapon-override.ts` (`applyWeaponOverrides`)
- Modify: `lib/utils/battle/spell/cast/state.ts`, `resolve-effects.ts` (підключення як `naturalWeapon`)
- Modify: `lib/utils/spells/editor/spell-only.ts`, `lib/utils/abilities/registry/effects/describe-spell-only.ts`, `components/spells/form/effects/spell-only-editors.ts` (+ новий редактор), `lib/server/content/json-schema.ts`, `messages/{en,uk}/editors.json` (+ `spellEffects.kinds.weaponOverride`), `lib/i18n/test/route-budgets.ts`
- Test: `lib/utils/spells/model/__tests__/weapon-override-schema.test.ts`, `lib/utils/battle/spell/cast/__tests__/weapon-override.test.ts`

Взірець обв'язки — коміт `6631dda66` (`naturalWeapon`): `git show --stat 6631dda66`.

**Interfaces — Produces:**
```ts
type TierDice = string | [string, string, string, string]; // index = cantripTier(level) - 1; '' = none
WeaponOverrideEffect = {
  kind: 'weaponOverride'; target: 'self' | 'targets'; duration: Duration;
  appliesTo: 'melee' | 'ranged' | 'all';
  ability?: AbilityKey | 'spellcasting'; die?: TierDice; damageType?: DamageType;
  extraDice?: TierDice; attackBonus?: number; damageBonus?: number;
  upcastEvery?: number; magical?: true; consumeOnUse?: true;
}
// frozen state on the ActiveEffect
interface WeaponOverrideState {
  appliesTo: 'melee' | 'ranged' | 'all';
  ability?: string; die?: string; damageType?: string; extraDice?: string;
  attackBonus?: number; damageBonus?: number; magical?: true;
}
applyWeaponOverrides(input: { participants; caster; targetIds; effects: WeaponOverrideEffect[];
  spell; castLevel; round; rules }): { participants; messages }
```

Правила заморожування (у `applyWeaponOverrides`):
- `ability: 'spellcasting'` → ключ із `ruleSystemOf(rules).magic.spellAbilityMod?.(caster)` (якщо повертає лише `mod` без ключа — додати ключ у результат хука d20; інакше пропустити override характеристики й написати в звіт).
- `TierDice`-масив → елемент `cantripTier(casterLevel) - 1` (`lib/utils/spells/model/dice.ts`; рівень кастера — як у `spellDice5e` викликачах); `''` → поле не ставиться.
- `steps = magic.upcast.steps(spell.level, castLevel)`; `+Math.floor(steps / upcastEvery)` до `attackBonus` і `damageBonus` (лише до заданих).
- `upsertTimedEffect({ timedKey: `${abilityKey}#wo${n}@${casterId}`, weaponOverride, rounds, type: 'buff', ...(consumeOnUse && { consumeOn: 'ownAttack' }) })` — перевірити, що `consumeAttackEffects` знімає ефект з `consumeOn` незалежно від `abilityEffects` (якщо ні — розширити умову на `weaponOverride`).

- [ ] Step 1: тести схеми — старі рядки `naturalWeapon`/`chooseOne` парсяться; `weaponOverride` без `appliesTo` → помилка; `die` масив довжини ≠ 4 → помилка; `upcastEvery: 0` → помилка (`.int().min(1)`).
- [ ] Step 2: тести касту — Shillelagh (кастер 5 рівня, `die: ['1d8','1d10','1d12','2d6']`, `ability: 'spellcasting'`) → стан `{die:'1d10', ability:'wis'}`; Magic Weapon (`attackBonus:1, damageBonus:1, upcastEvery:2`) слоти 2/4/6 → +1/+2/+3 на цілі-союзнику; True Strike → ефект з `consumeOn: 'ownAttack'`.
- [ ] Step 3: реалізація схеми + обв'язки + `applyWeaponOverrides`; тести зелені (`pnpm test:run <файли>`).
- [ ] Step 4: ратчети (Global Constraints), commit `feat(p9b): weaponOverride spell effect`.

### Task 2: `effectiveAttack` і підключення до атаки

**Files:**
- Create: `lib/utils/battle/attack/effective-attack.ts`
- Modify: `lib/utils/battle/attack/ability.ts` (`attackAbilityOf`: `attack.abilityOverride` має пріоритет над `combat.attackAbility` і default)
- Modify: `lib/utils/battle/attack-phase/request.ts` (`findAttack` повертає `effectiveAttack(...)`), `lib/utils/battle/view/hero.ts`, `lib/utils/characters/sheet/lines.ts`, прев'ю атаки (знайти: `grep -rn "battleData.attacks" lib/utils/battle lib/hooks components/battle | grep -v __tests__`)
- Test: `lib/utils/battle/attack/__tests__/effective-attack.test.ts`, `lib/utils/battle/attack/__tests__/weapon-override-battle.test.ts`

**Interfaces:**
- Consumes: `ActiveEffect.weaponOverride: WeaponOverrideState`, `BattleAttack.abilityOverride` (Task 1).
- Produces: `effectiveAttack(p: BattleParticipant, attack: BattleAttack): BattleAttack` — чиста, без rules.

Логіка: фільтр живих ефектів (`liveActiveEffects` або той самий предикат, що в `collectModifiers`) з `weaponOverride`, що підходять за `appliesTo` (`attack.type`/kind — як у `attackKind`-хелпері, знайти поруч у `attack/`); атаки з id `GRANTED_ATTACK_PREFIX` пропускаються; береться **останній** у масиві `activeEffects` (найновіший). Копія: `damageDice = die ?? damageDice`, `damageType`, `attackBonus += attackBonus`, `damageBonus += damageBonus`, `extraDice` — у додаткові частини (подивитися, як `attackDamageParts` збирає `extraDice`; якщо `BattleAttack` не має поля для додаткових кубиків — додати `extraDamage?: { dice: string; type: string }` і читати в `attackDamageParts`), `magical` → `properties` з `magical`, `abilityOverride = ability`. Без підходящих ефектів повертає **той самий об'єкт** (референсна рівність — тест).

- [ ] Step 1: unit-тести: melee-override не чіпає ranged; `granted:*` не чіпається; два ефекти → найновіший; без ефектів → `toBe(attack)`; `abilityOverride` змінює `attackAbilityOf(...).key`.
- [ ] Step 2: бойовий тест через `runBattleMutation` атаки: Shillelagh-герой із WIS 16/STR 8 — бонус атаки й шкода від WIS, кубик 1d8; True Strike — після першої атаки ефект знято, друга атака без override; прев'ю (`view/hero.ts` або хелпер прев'ю) = серверний бонус.
- [ ] Step 3: реалізація + підключення; тести зелені.
- [ ] Step 4: ратчети, commit `feat(p9b): effectiveAttack reads weapon overrides`.

### Task 3: `wfrpWeaponQuality` — схема, рядок, валідатор

**Files:**
- Modify: `systems/wfrp/rules/ability-effects.ts` (схема у `WFRP_EFFECT_SCHEMAS`), `systems/wfrp/rules/ability-effect-rows.ts` (рядок за взірцем `castMod`, `static: true`), `systems/wfrp/rules/trait-kinds.ts` (`WFRP_EFFECT_KINDS` у порядку рядків), `messages/{en,uk}/abilityRegistry.json` (`effects.wfrpWeaponQuality`, `summary.effects.wfrpWeaponQuality`)
- Modify: `scripts/templates/systems/wfrp/spells.ts` (`grantIssues` приймає `wfrpWeaponQuality`)
- Test: `systems/wfrp/__tests__/rules/weapon-quality-schema.test.ts`; оновити `lib/utils/abilities/__tests__/describe-fixtures.ts`, `describe-golden` snapshot (`-u` лише для цього файла), `trait-effects.test.ts`

**Interfaces — Produces:**
```ts
WfrpWeaponQualityEffect = {
  kind: 'wfrpWeaponQuality';
  appliesTo: 'melee' | 'ranged' | 'all' | 'unarmed';
  qualities?: QualityRef[];          // existing schema from equipment (guard.ts rules: strength only for entangled)
  damage?: string;                   // formula with WFRP variables (wpb, sb, fb, …)
  damageMode?: 'add' | 'set';        // default add; set replaces the weapon's flat damage
  ignoreAp?: true; magical?: true;
}
```
Валідація: хоча б одне з `qualities`/`damage`/`ignoreAp`/`magical`; ключі якостей — з реєстру `qualities.ts`.

- [ ] Step 1: тести схеми (валідний, порожній → помилка, невідома якість → помилка, `strength` на не-entangled → помилка); тест валідатора Grim: `grantAbility` з `wfrpWeaponQuality` без issues.
- [ ] Step 2: реалізація; оновити фікстури/snapshot; тести зелені.
- [ ] Step 3: ратчети, commit `feat(p9b): wfrpWeaponQuality effect`.

### Task 4: `weaponRefsOf` — якості з ефектів у розв'язанні атаки

**Files:**
- Create: `systems/wfrp/rules/combat/weapon-refs.ts`
- Modify: `systems/wfrp/rules/combat/weapon-use.ts` (`canonWeaponUse`), `defence.ts:38`, `resolve-attack/result.ts:~224`, `hit-model.ts:~40`, `trap-blade.ts:~78`, `weapon-wear.ts:~10` (усі прямі `slot.qualities`), `mitigate.ts` (`baseDamage` — крок `damage`; поглинання — `ignoreAp`)
- Test: `systems/wfrp/__tests__/rules/combat/weapon-refs.test.ts`, `systems/wfrp/__tests__/rules/combat/weapon-quality-battle.test.ts`

**Interfaces:**
- Consumes: `WfrpWeaponQualityEffect` (Task 3).
- Produces:
```ts
weaponEffectsOf(wielder: BattleParticipant, attack: BattleAttack, participants: BattleParticipant[]): WfrpWeaponQualityEffect[]
weaponRefsOf(wielder, attack, participants): { qualities: QualityRef[]; flaws: QualityRef[] } // slot refs + effect qualities, dedup by key (effect wins)
```
`weaponEffectsOf` = `collectModifiers(participants, wielder.id, { systemKind: 'wfrpWeaponQuality' }).entries` → ефекти за `appliesTo` (`unarmed` — той самий предикат, що позначає атаку `unarmedAttack()`; `melee`/`ranged` — за типом атаки). Якщо якийсь прямий читач не має учасників — передати їх з викликача; не дублювати логіку.
`damage`: формула через `evaluateFormula` + контекст власника ефекту (`formulaContext`); `add` — сума, `set` — замінює плоску шкоду зброї (SB лишається за `noSb`). `ignoreAp`: AP локації цілі = 0 для цієї атаки.

- [ ] Step 1: тести: якість `damaging` з ефекту з'являється в `canonWeaponUse(...).refs.qualities`; `unbreakable` з ефекту рятує зброю в `weapon-wear`; ефект `appliesTo: 'unarmed'` не діє на меч; `damage: 'wpb'` додає WPB; `set` замінює; `ignoreAp` → AP 0; `inflict ablaze` → ціль отримує `ablaze` на влучання; після спливу ефекту — нічого з цього.
- [ ] Step 2: реалізація; тести зелені + `pnpm test:related` на змінені WFRP-файли.
- [ ] Step 3: ратчети, commit `feat(p9b): WFRP weapon qualities from active effects`.

### Task 5: призов — `startCondition`, `endsWithCaster`, Grim-валідатор

**Files:**
- Modify: `lib/utils/abilities/schema/effects.ts` (`summon`: `startCondition?: string` (min 1), `endsWithCaster?: true`), `lib/utils/abilities/engine/core/types.ts` (`SummonRequest`), `lib/utils/abilities/registry/effects/summon.ts`, `lib/utils/battle/summon/ability-summons.ts`
- Modify: `types/battle.ts` (`SummonLife.casterId?: string`), `lib/utils/battle/summon/dismiss.ts` (`expired`: `casterId` і кастер не `isActive` → зникає)
- Modify: `scripts/templates/systems/wfrp/spells.ts` (`supportKindOf`/`effectIssues`: `summon` лише з `unitId`; `chooseOne` з опціями `summon`/`transform`; `startCondition` ∈ ключі `conditionSet.catalog` системи шаблону)
- Modify: редактор summon у ability-редакторі (поля з `fields`/defaults реєстру) + i18n `abilityRegistry.json` для двох полів
- Test: `lib/utils/battle/summon/__tests__/start-condition.test.ts`, `systems/wfrp/__tests__/rules/summon-wfrp.test.ts`, тест валідатора Grim

**Interfaces — Produces:** після створення кожного призваного: `ruleSystemOf(rules).conditionSet.apply(ps, id, { key: startCondition, round, source, sourceName: ability.name, rules, rng })` (сигнатура як у `registry/effects/state/index.ts:66`). `summonLife` пишеться і коли є лише `endsWithCaster` (без `duration`/концентрації).

- [ ] Step 1: тести: d20-призов зі `startCondition: 'prone'` → призваний prone; WFRP-юніт з Grim-подібного фікстура (`unitId`) призивається, `startCondition: 'prone'` дає WFRP-стан prone; `endsWithCaster` — кастер HP 0 → після `dismissExpiredSummons` призваний `dismissed`; без поля — лишається; невідомий стан → валідатор Grim issue, рантайм не кидає (`conditionSet.apply` для невідомого ключа — перевірити й захистити).
- [ ] Step 2: перевірити `transform` (9a) для WFRP-учасника одним тестом (Wild Shape: `options` з двох Grim-звірів); якщо не працює — не чинити, записати в звіт (Wild Shape → PARTIAL).
- [ ] Step 3: реалізація; тести зелені.
- [ ] Step 4: ратчети, commit `feat(p9b): summon start condition and caster-bound lifetime`.

### Task 6: дані, verdicts, метрика, переклад

**Files:** `scripts/srd/overrides/spells-utility.ts` (Shillelagh, True Strike), `scripts/srd/overrides/spells.ts` (Magic Weapon), `data/templates/grim-d100/spells.json`, `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, uk-словники офіційних шаблонів (де лежали переклади 9a: `git show --stat 3b97b2dd4 | grep -i uk`), `docs/STATUS.md`.

- [ ] Step 1: `pnpm content:coverage --template srd-5.2` і `--template grim-d100` → зберегти «до».
- [ ] Step 2: SRD: Shillelagh `{weaponOverride, target:'self', appliesTo:'melee', ability:'spellcasting', die:['1d8','1d10','1d12','2d6'], magical:true, duration: 1 хв}` (+ `chooseOne` force — лише якщо дешево, інакше PARTIAL з ключем); Magic Weapon `{target:'targets', appliesTo:'all', attackBonus:1, damageBonus:1, upcastEvery:2, magical:true}` (прибрати старий `modifyStat`); True Strike `{target:'self', appliesTo:'all', ability:'spellcasting', damageType:'radiant', extraDice:['','1d6','2d6','3d6'], consumeOnUse:true, duration: rounds(1)}` (прибрати старий advantage-flag). Перекомпілювати шаблон SRD тим скриптом, що й 9a (`grep srd package.json`).
- [ ] Step 3: Grim (прибрати `executionMode:'manual'`, додати `spellEffects`; `grantAbility` + пасивна здібність з `wfrpWeaponQuality`, тривалість-формула як у Mantle Ward): Blaze Brand (`damage:'sb+6'`, `damageMode:'set'`, `qualities:[damaging, inflict ablaze]`, magical), Blessed Spear (damaging, magical; `fb`), Even-Handed Blade (`ignoreAp`, magical; `fb`), Frostbite Bolt (`damage:'sl'` якщо змінна є — інакше PARTIAL, `inflict fatigued`, magical; `fb`), Hallowed Edge Boon (`target: ally`, magical, 6 раундів), Hallowed Hammer (`damage:'fb'`, `inflict ablaze`, magical), Temper Bands (`damage:'wpb'`, `unbreakable`, magical), Claw Bloom (`appliesTo:'unarmed'`, `inflict bleeding`, magical, `damage` за текстом). Призови: Bone Binding, Grave Rising (`mire-skeleton`/`barrow-shambler`, `startCondition:'prone'`, Grave Rising `endsWithCaster`), Pack Howl (`gaunt-wolf`, `fb` раундів), Wild Ally, Herd Command (`chooseOne` між 2–4 звірами бестіарію), Wild Shape (`transform` з `options`, якщо Task 5 підтвердив), Crawling Plague (рій, PARTIAL), Night Mount (`plough-mare`, PARTIAL). `pnpm template validate` (або команда з `package.json`) без issues.
- [ ] Step 4: `verdicts.json`: повністю закриті → `FULL, keys: []`; решта → `PARTIAL` з ключами, що лишилися (WQ narrative, SM count/control, MOUNT_RIDING тощо).
- [ ] Step 5: метрика «після» → таблиця приросту в `docs/STATUS.md`; переклад нових uk-записів офіційних шаблонів (назви здібностей/описи, додані в Steps 2–3).
- [ ] Step 6: тести шаблонів (`scripts/templates/grim-d100/__tests__/real-data.test.ts`, `p6-grim.test.ts`, `p6-validators.test.ts`, SRD-тести даних — `pnpm test:related` на змінені файли), ратчети, commit `feat(p9b): SRD/Grim weapon and summon data, coverage`.

---

## Фінал (контролер)

1. Один `pnpm test:run`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit -p .`; `pnpm cycles`; `pnpm lint:dirs --changed main`.
2. Одне Opus-рев'ю всієї гілки → одна хвиля виправлень.
3. `/simplify` (1–2 агенти).
4. `docs/architecture/abilities.md` (`weaponOverride`, `wfrpWeaponQuality`, `summon.startCondition/endsWithCaster`), `docs/architecture/battle.md` (`effectiveAttack`, `weaponRefsOf`, `summonLife.casterId`), `docs/STATUS.md`, whats-new за потреби.
5. Merge — лише після «так», у тимчасовому worktree; `git mv` spec + план 9b у `docs/archive/superpowers/` у merge-коміті; без push.

# Покриття здібностей 11d — заклинання SRD 5.2 і 2 риси — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`. Спільні правила виконавців — `.superpowers/sdd/2026-12-09-ability-coverage-p11d-srd-spells/implementer-common.md` (за зразком `docs/archive/superpowers/reports/2026-12-08-ability-coverage-p11c/implementer-common.md`, тека `../dnd-tracker-p11d`), ledger — `progress.md` у тій самій теці. Агенти (Sonnet) запускають лише точкові тести (`pnpm test:related <files>` / `pnpm test:run <file>`) і `pnpm exec eslint --fix <touched>`. Заборонено: повний `test:run`, repo-wide `tsc`/`pnpm lint`, `git stash/reset/checkout/clean`, push. Коміт — наприкінці кожної задачі. Фінальні гейти (повний `test:run`, `tsc`, `cycles`, ратчети, lint за теками) запускає контролер.

**Goal:** закрити рядки заклинань SRD 5.2 з межі README §5: D-правки, баги, CLS-FIX, TURNSTART-SKIP, S-пакет групи C і риси night-spirit + grappler (11d-1); S-пакети A і B та ILL-1 (11d-2).

**Spec:** `docs/superpowers/specs/2026-12-09-ability-coverage-p11d-srd-spells-design.md` — схеми (§5, §6, §6a), бюджети (§4), дані за рядками (§7), звірка тверджень (§3). **Вхід:** `docs/superpowers/research/2026-12-09-p11d-srd-spells-recount/` (канон рядка — `group-*.md`).

## Global Constraints

- **Міграцій БД і нових HTTP-маршрутів немає.** Бій змінюється лише в наявних пайплайнах (`runBattleMutation`, дельти).
- **Ядро не називає систем.** d20-речі — `systems/d20/rules` (Study, `d20Grapple`, `dragFree`, `rollModifier floor` для check, рятівки кінця ходу). Ратчети систем, i18n, кирилиці, розміру, `ui-scale` лише зменшуються.
- **Бюджети розміру** (спека §4): після T1 нові схеми — у `schema/effects-state.ts` і `spells/model/schema-grants.ts`; `effects.ts`, `schema.ts`, `registry/effects/index.ts`, `hp.ts`, `turn-start.ts`, `conditions.ts`, `flags.ts`, `attack/process/run.ts`, `collect-modifiers.ts`, `move-mutation.ts` ростуть хіба що на рядок виклику/спреду. Не виходить — «budget request» у звіт, бюджет не піднімається.
- **Нове поле ефекту** = Zod-схема + рядок реєстру (`fields`, `describe`) + i18n в обох локалях (`messages/{uk,en}`) + тест схеми + тест читача.
- **OpenAPI:** задача, що змінює схеми, піднімає стелю в `lib/server/content/__tests__/openapi.test.ts:102` до виміряного + коментар `11d <id> ~N KB, measured X KB`.
- **Дані:** задача правит лише `scripts/srd/overrides/*.ts` + тести overrides. `pnpm srd:build`, `data/templates/srd-5.2/*.json`, `i18n/uk.json`, знімок `spells-derive.json`, вердикти й метрика — **лише T15 і T23**. Після `srd:build` файли поза `spells.json`, `feats.json`, `i18n/uk.json` відкочуються `git restore <ці шляхи>` (єдиний дозволений restore).
- Коментарі англійською, мінімальні. Помилки — `lib/constants/api-errors.ts` з текстами в обох локалях.
- **Пари для одного виконавця:** (1,2), (3,4), (5,6), (7,8), (9,10), (11,12), (13,14), 15 — контролер; (16,17), (18,19), (20,21), (22,23). Пари йдуть строго послідовно. Спільні файли сусідніх пар: `scripts/srd/overrides/*` (усі задачі даних — різні ключі), `zone-schema-factory.ts` (T19 → T20, T21).

## Review Focus

1. T1 — чисте перенесення: жодної зміни поведінки, тести без правок очікувань, `cycles` 0.
2. TURNSTART-SKIP і CLS-FIX: зона без маркерів і решта шаблонів — без змін (порівняння `--json` до/після).
3. CLEANSE без нових полів, `dot` без `tick`, `hitRider` без `onHit`, `grantCast` без `upcastDice` — байт-у-байт як раніше.
4. LINK: ефект без якоря не чіпляється; знімається разом зі станом/грантом.
5. A-CHARM-IMM: перевірити тести шаблонів HOMM/Grim з `charm`.
6. ILL-1: зір глядача без `seenThroughBy` — як раніше; туман бою не протікає.
7. Вердикти: FULL лише для рядків, чиє канонічне бойове ядро зіграно (спека §7).

---

## 11d-1 (сесія 1)

**Очікувано після 11d-1:** spells 174/116/38/12 → **257/66/1/16** (FULL 79,3 %, F+P 99,7 %); feats 18/0/3 → **20/0/1**.

### Task 1: підготовка — винесення з файлів на бюджеті

**Files:** Create `lib/utils/abilities/schema/effects-state.ts` (`DotSchema`, `HotSchema`, `CleanseSchema`, `HealSchema`, `EndEffectSchema` + типи; `effects.ts` імпортує й спредить), Create `lib/utils/spells/model/schema-grants.ts` (`InlineCastSchema`, `GrantCastSchema`, `GRANT_CAST_COSTS`, `HitRiderSchema`, `GrantAbilitySchema`, `ChooseOneSchema`), Create `lib/utils/abilities/registry/effects/hp-dot.ts` (рядки `dot`/`hot`), Create `lib/utils/abilities/registry/effects/random-of.ts` (рядок `randomOf`), Create `lib/utils/battle/turn/turn-flags.ts` (`resetTurnFlags`), `ratchets/file-size-exempt.json` (знизити записи через `--write` ратчета розміру).

- Порядок оголошень зберігається там, де схеми посилаються одна на одну (`ChooseOneSchema` → `GrantAbilitySchema`). Публічні експорти лишаються доступними з тих самих модулів (re-export), щоб не чіпати імпортерів.
- [ ] Тести схем, реєстру, касту, старту ходу проходять **без змін очікувань**: `pnpm test:related <5 нових + 5 змінених файлів>` → PASS.
- [ ] `pnpm cycles` — без нових циклів; OpenAPI-розмір не змінився (±0,01 KB).
- [ ] `wc -l` старих файлів — нижче бюджету; кирилиці в нових файлах немає.
- [ ] Коміт `refactor(p11d): split budget-bound schema and engine files`.

### Task 2: інструмент і баги рушія — CLS-FIX, TURNSTART-SKIP, A-CHARM-IMM

**Files:** `scripts/content/lib/load.ts` (гілка `grantAbility`: `e.modifiers` → як ефекти, непорожні `markers` → `{kind:'marker'}`), `lib/utils/battle/turn/turn-flags.ts`, `lib/utils/abilities/registry/effects/control.ts`. Tests: `scripts/content/__tests__/` (load/classify), `lib/utils/battle/turn/__tests__/turn-flags.test.ts`, `registry/__tests__/` (charm).

- `resetTurnFlags`: `const fresh = updated.activeEffects.filter(e => !original.activeEffects.some(o => o.id === e.id))`; маркери — з `original` ∪ `fresh`.
- [ ] CLS-FIX: рядок із `grantAbility {ability.effects:[note], modifiers:[speed −50%], markers:[no_reaction]}` → клас `structured`; slow → не NONE.
- [ ] CLS-FIX регресія: `pnpm -s content:coverage --template <srd-5.2|grim-d100|heroes-homm> --json` до/після — змінюється лише slow.
- [ ] TURNSTART-SKIP: зона `onTurnStart` з `no_bonus_action` + `skip_action 100` на провалі → цього ходу `hasUsedAction`/`hasUsedBonusAction` = true; наступний хід поза зоною — false; зона без маркерів — прапорці як раніше.
- [ ] A-CHARM-IMM: ціль із `conditionImmunity ['charmed']` → `charm` не діє, лог `immune`; з `['charm']` — як раніше; без імунітету — перехід боку.
- [ ] `pnpm test:related` → PASS. Коміт `fix(p11d): grant modifiers in coverage, turn-start zone denial, charmed immunity vs charm`.

### Task 3: дані групи A (D-правки, NARR, баги)

**Files:** `scripts/srd/overrides/spells-utility.ts` (константа `DIVINATION_TARGETED`, рядки), `scripts/srd/overrides/spells.ts` (dominate ×3, suggestion ×2, phantasmal-force, irresistible-dance, hypnotic-pattern, antipathysympathy), тести overrides (`scripts/srd/__tests__/spell-overrides*.test.ts`). Рядки — спека §7.1 «A».

- [ ] 14 A → FULL мають очікувані ефекти (по одному асерту на рядок: тип ефекту і ключове поле).
- [ ] illusory-script, sending, telepathic-bond — `utility()`/note (для вердикту NARR у T15); thaumaturgy — `chooseOne` з `checkAdvantage intimidation`; speak-with-plants — зона `difficult`.
- [ ] N→P рядки (arcanists, minor/silent/major/programmed-illusion, dream, magic-jar, antipathysympathy) — без `mark`+`note`-only, клас `structured`/`utility`.
- [ ] dominate ×3: без `saveEnds`, є `charm` і `saveModeIf`; suggestion ×2: `breakOnDamage` + `sourceSide`; phantasmal-force: одна ціль, без `dealDamage` на касті; hypnotic-pattern: `allyHelp`.
- [ ] `pnpm test:run scripts/srd/__tests__/<touched>` → PASS. Коміт `data(p11d): group A spell fixes and narrative review`.

### Task 4: дані групи B (narrative → utility, D-правки, баги)

**Files:** `scripts/srd/overrides/spells-utility.ts`, `spells.ts` (wind-wall, tsunami, reverse-gravity, move-earth, prismatic-wall — новий ключ), `spells-riders.ts` (divine-word), тести overrides. Рядки — спека §7.1 «B».

- [ ] Жоден рядок групи B не використовує `narrative()` (перевірка в тесті: `mark`+`note`-only немає серед 61 слагу групи).
- [ ] 21 B → FULL: асерт на рядок; divine-word — `area`, `when targetCreatureType → leaveMap banish`; reverse-gravity — `immobilized` і грант `effectExpired`.
- [ ] create-food-and-water, elementalism, mending — `utility()`.
- [ ] prismatic-wall: override існує, `blocksSight`, `side enemies`, Dex half 12d6 fire; wind-wall: без `difficult`/`blocksFire`, `blocksMissiles`; tsunami: `saveHalf`; animate-dead: +2 за рівень.
- [ ] Тести overrides → PASS. Коміт `data(p11d): group B utility rows and zone fixes`.

### Task 5: дані групи C (D-правки, баги на P-рядках)

**Files:** `scripts/srd/overrides/spells.ts` (chill-touch — новий ключ, blink, finger-of-death, resilient-sphere, shillelagh, conjure-minor-elementals, wish, sanctuary, enlargereduce), `spells-utility.ts` (goodberry, phantom-steed, planar-ally, reincarnate), тести overrides. Рядки — спека §7.1 «C».

- [ ] 10 C → FULL: асерт на рядок; blink — `turnEnd` + `chance 50`; goodberry — `area ally`, `grantCast target eventTarget uses 1`.
- [ ] conjure-minor-elementals — без `summonInline`, є `anchoredZone` + `damageBonus perMark`; wish — без `restoreSpellSlot`/`grantAction`; sanctuary — третій грант `damageTaken`; enlargereduce — дві опції.
- [ ] finger-of-death: юніт-тест касту — гуманоїд, убитий шкодою, встає зомбі на боці кастера; не-гуманоїд — ні.
- [ ] Тести → PASS. Коміт `data(p11d): group C spell fixes`.

### Task 6: CLEANSE-FILTER + HEAL-UPCAST + HEAL-POOL

**Files:** `schema/effects-state.ts` (`cleanse.{conditions,spellIds,exhaustion,reductions}`, `heal.{upcastAmount,pool}`), Create `registry/effects/state/cleanse-filter.ts` (`matchesCleanse(effect, filter): boolean`), `registry/effects/state/index.ts` (виклик), heal-apply у `hp.ts` (виклик `splitHealPool(amount, targets): Map<id, number>` з нового `registry/effects/heal-pool.ts`), рядки реєстру + i18n, OpenAPI-стеля. Дані: lesser/greater-restoration, heal, mass-heal, remove-curse, dispel-evil-and-good.

- [ ] `cleanse` без нових полів — той самий набір знятих ефектів, що раніше (регресія на 3 наявних даних).
- [ ] `cleanse {conditions:['poisoned']}` знімає poisoned, лишає blinded і дебаф; `spellIds:['bestow-curse']` знімає ефект bestow-curse, лишає hex; `exhaustion:1` −1 рівень; `reductions` знімає від'ємний `maxHpBoost`.
- [ ] greater-restoration: `chooseOne` → вибрана опція знімає лише своє.
- [ ] `heal.pool 700`: цілі з 100/300 нестачі → 100 і 300, решта не губиться для третьої цілі; `upcastAmount 10` на слоті 7 (база 6) → +10.
- [ ] dispel-evil-and-good: Break знімає charmed і рве концентрацію кастера; Dismissal — лише для 5 типів.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d): filtered cleanse, heal upcast and pooled heal`.

### Task 7: райдери — RIDER-ON-HIT, RIDER-EXTRA-VS, RIDER-SAVE-ADV

**Files:** `spells/model/schema-grants.ts` (`HitRiderSchema.onHit`, `extraVs`, `save.saveModeIf`), `battle/attack/process/hit-rider.ts` (`onHit` петля, `castLevel` у стані, `extraVs` у `riderDamage`, mode рятівки), стан райдера (тип `hitRider` в `types/battle`), рядок реєстру + i18n, OpenAPI. Дані: searing-smite, shining-smite, ensnaring-strike, divine-smite.

- [ ] `onHit` накладається до рятівки й без неї; райдер без `onHit` — як раніше.
- [ ] searing-smite на слоті 3 (база 1): влучання +3d6 fire, dot 3d6 на старті ходу цілі, потім Con save кінчає.
- [ ] shining-smite: ціль `revealed`, атаки по ній з Advantage, світло 5.
- [ ] divine-smite проти fiend: +1d8 radiant; проти humanoid — ні.
- [ ] ensnaring-strike проти Large: рятівка з Advantage; Medium — звичайна.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d): unconditional, type-bound and upcast hit riders`.

### Task 8: grant-касти — UPCAST-GRANT, CHOICE-GRANT

**Files:** `schema-grants.ts` (`InlineCastSchema.upcastDice`, `cantripScaling`; `ChooseOneSchema` += `GrantCastSchema`, max 12), `battle/spell/cast/grant-cast.ts` (`castLevel` у `SpellGrant`), повторний каст гранту (кубики тією ж формулою, що основний каст — знайти й перевикористати функцію апкасту), `battle/spell/cast/state.ts` (`expandChosen` для `grantCast`), i18n, OpenAPI. Дані: conjure-fey, dragons-breath, flame-blade, produce-flame, resistance.

- [ ] flame-blade на слоті 4 (база 2): атака гранту 5d6 (3d6 + 2); на базовому — 3d6.
- [ ] produce-flame (cantrip) у героя 11 рівня: 3d8; каст BA не завдає шкоди.
- [ ] dragons-breath: вибір cold → конус гранту cold; апкаст +1d6.
- [ ] resistance: 11 опцій приймаються схемою (≤ 12); вибраний тип зменшує лише свою шкоду.
- [ ] grantCast без нових полів — як раніше. `pnpm test:related` → PASS. Коміт `feat(p11d): upcast and choice for granted casts`.

### Task 9: SAVE-EXT — фіксований DC, autoFail/willing, рятівки проти стану, CURE-SAVE

**Files:** `spells/model/schema.ts` (`resolution.save.dc`, `saveModeIf.mode` += `autoFail` — лише рядки enum/поля), `battle/spell/cast/outcome-save.ts`, `schema/kinds.ts` (`saveAdvantage.vsConditions`), `systems/d20/rules/saves/roll-save.ts` (стан у контексті), `schema/effects*.ts` (`applyCondition.cureSave`), `registry/effects/state/cleanse-filter.ts` (рятівка перед зняттям), i18n, OpenAPI. Дані: contact-other-plane, blight, levitate, protection-from-poison.

- [ ] contact-other-plane: self, DC 15 Int незалежно від DC кастера; провал → 6d6 psychic + incapacitated до відпочинку.
- [ ] blight проти Plant → провал без кидка; проти Humanoid — кидок.
- [ ] levitate на союзника → без рятівки (willing = `not actorIsEnemy`); на ворога — Con save.
- [ ] protection-from-poison: Advantage на рятівку, що накладає poisoned; на іншу — ні.
- [ ] `cureSave`: `cleanse [poisoned]` на poisoned з `cureSave con` → кидок; провал — стан лишається.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d): fixed-dc, auto-fail and condition-aware saves`.

### Task 10: LINK + DOT-TICK + MAXHP-LOCK

**Files:** `registry/effects/linked-condition.ts` (`linkedConditionId(target, abilityKey, ownerId, condition?)`), `schema-grants.ts` (`GrantAbilitySchema.linkedToCondition`), `schema/effects*.ts` (`linkedToCondition` на `flag`/`modifyStat`, `dot.tick`, прапорець `maxHpLock`), `battle/spell/cast/grant-ability.ts`, apply `flag`/`modifyStat` (однорядкові виклики), `registry/effects/hp-dot.ts` (тики), `battle/turn/advance-turn.ts` (`failedSave` у циклі `saveResults`, `turnEnd`-тики), читач `maxHpBoost` (`hp.ts`, виклик), i18n, OpenAPI. Дані: contagion, suggestion, mass-suggestion (пресети), vitriolic-sphere, weird, aura-of-life.

- [ ] `linkedToCondition:'charmed'`: ціль без charmed → грант не чіпляється; charmed знято → грант знято.
- [ ] contagion: опція Wis → `saveDisadvantage wis` діє, поки poisoned; poisoned знято → флаг знято.
- [ ] weird: провал рятівки кінця ходу → 5d10; успіх → стан і dot зняті, шкоди немає. Dot без `tick` — на старті ходу, як раніше (d20 і d6pool).
- [ ] vitriolic-sphere: провал → 5d4 у кінці наступного ходу цілі; успіх → без dot.
- [ ] aura-of-life: союзник на 0 HP на старті ходу → 1 HP; союзник з HP — без лікування; `maxHpLock` блокує зниження max HP.
- [ ] suggestion: пресет `flee` → `forcedAction` на старті ходу, знімається з charmed.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d): condition-linked grants and flags, dot tick timing, max hp lock`.

### Task 11: зони — ZONE-MOVE-FREE, side split, CT-WHO

**Files:** `spells/model/zone-schema-factory.ts` (`move.by` += `'free'`), `battle/spell/zone-move*` (`moveZone`: гілка вартості, раз на хід кастера), `battle/spell/zone-fire.ts` (лише якщо контекст тригера не має кастера актором), `schema/conditions.ts` (`targetCreatureType.who`), `registry/conditions.ts` (один рядок), UI кнопки руху зони (наявна; підпис для `free`), i18n, OpenAPI. Дані: conjure-animals, conjure-celestial, holy-aura.

- [ ] `move.by:'free'`: перший рух за хід кастера без витрати дії; другий → `ZONE_MOVE_NO_ACTION`; на наступному ході — знову.
- [ ] conjure-celestial: ворог у циліндрі → Dex save 6d12 radiant; союзник → heal 4d12+mod; кінець ходу — те саме.
- [ ] conjure-animals: ворог, що закінчує хід у зоні, → Dex save 3d10; кастер має Adv на Str save.
- [ ] holy-aura: fiend б'є носія в melee → Con save → blinded; humanoid — нічого. `targetCreatureType` без `who` — як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d): free zone move, ally-split zone triggers, creature type subject`.

### Task 12: риси — night-spirit і grappler

**Files:** `schema/kinds.ts` (`CONDITION_ENDS_ON` += `'ownAction'`), точка витрати дії/BA/реакції (знайти, де ставляться `actionFlags.hasUsed*`; одна функція-хелпер, що знімає стани `ownAction`), `schema/conditions.ts` + `registry/conditions.ts` (`targetHasCondition.bySelf`), `systems/d20/rules/ability-effects.ts` (`d20Grapple` → `runGrapple`), d20 прапорець `dragFree` (`system-flags`) + `systems/d20/rules/actions/movement.ts:90`, `scripts/srd/overrides/feats.ts` (`boon-of-the-night-spirit`, `grappler`), i18n. Tests: `systems/d20/rules/actions/__tests__/`, тест рис (`scripts/srd/__tests__/feats.test.ts`).

- [ ] night-spirit: BA у dim/dark → invisible; атака → invisible знято; BA у bright → відмова.
- [ ] night-spirit: старт ходу в темряві → resistance fire 50 %, psychic — ні; переміщення в bright → resistance знято (`endEffect`).
- [ ] grappler: влучання unarmed у дії Attack → `runGrapple` з `grappleDc`; другий раз за хід — ні; Adv лише по цілі, яку тримає носій (`bySelf`), не чужій.
- [ ] `dragFree`: тягнути схоплену ціль — вартість без подвоєння; без прапорця — як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d): night spirit and grappler feats`.

### Task 13: атака/каст — NO-OA, SPELL-FAIL, EXTRA-DMG-TYPE

**Files:** `EffectMarker` (`no_opportunity_attacks`), `battle/reaction/offers.ts`, прапорець `spellFailure` (схема + перевірка на старті каста — знайти вхід `spell` мутації/пайплайна), `weaponOverride.extraDamageType` (схема + читач тірів), `scripts/srd/overrides/spells.ts` (shocking-grasp — новий ключ, slow `spellFailure 25 somaticOnly`, true-strike `chooseOne`), i18n, OpenAPI.

- [ ] shocking-grasp: ціль не отримує пропозиції OA до свого ходу; на своєму ході — отримує.
- [ ] slow: rng < 25 на заклинанні з S → каст провалюється, слот і дія витрачені, лог; без S — без перевірки.
- [ ] true-strike: опція radiant → основна шкода radiant; опція «звичайний» → тип зброї + тіри radiant.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d): no opportunity attacks, spell failure, extra damage type`.

### Task 14: SPELL-LEVEL-FILTER, RANDOM-PER-TARGET, REST-GRANT

**Files:** схема `spellImmunity.{maxLevel,upcastLevel}`, `battle/spell/spell-immunity.ts` (`level` аргументом; виклики передають рівень каста), `registry/effects/random-of.ts` (`perTarget`), utility-ефект `restBenefit` (`UTILITY_EFFECT_SCHEMAS` + `lib/server/characters/core/utility-cast-handler.ts` → наявна операція короткого відпочинку), `scripts/srd/overrides/*` (globe-of-invulnerability, prismatic-spray, prayer-of-healing), i18n, OpenAPI.

- [ ] globe на слоті 6 (`maxLevel` 5 + 1): fireball 3-го рівня по цілі з globe → без ефекту; 7-го → діє. «Ззовні» не перевіряється — цілі globe фіксуються на касті (рішення власника §2.6).
- [ ] `spellImmunity` без `maxLevel` — як раніше.
- [ ] prismatic-spray: 3 цілі, rng-пресет → три різні опції; `perTarget` відсутній — одна опція всім.
- [ ] prayer-of-healing: utility-каст на 2 героїв → у кожного перезаряджено `rest: short`-ресурси, +2d8 HP без модифікатора; повторно до long rest → відмова. Якщо операцію відпочинку не викликати без нового маршруту — DONE_WITH_CONCERNS, рядок лишається P.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d): spell level immunity, per-target random, short rest benefit`.

### Task 15 (контролер): дані, вердикти, метрика, документація 11d-1

**Files:** `pnpm srd:build` → `data/templates/srd-5.2/{spells,feats}.json`, `i18n/uk.json` (нові `note`/`label`), `scripts/srd/__tests__/__file_snapshots__/spells-derive.json`, `data-integrity*`-тести, `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (`srd-5.2.spells`, `feats`), `docs/architecture/{abilities,battle}.md`, `docs/STATUS.md`.

- [ ] Вердикти: 83 рядки → FULL (спека §7.1–7.2), 6 → NARRATIVE, thaumaturgy/speak-with-plants з NARR; P-рядки — чесні ключі хвостів (§7.4); night-spirit, grappler → FULL.
- [ ] `pnpm template i18n status srd-5.2 uk` — без нових неперекладених.
- [ ] **Замір:** `pnpm content:coverage --template srd-5.2` → spells **257/66/1/16**, feats **20/0/1**. Розбіжність > ±2 — перелік рядків у звіт.
- [ ] Тести `scripts/srd`, `scripts/content`, `openapi` → PASS; далі гейти контролера. Коміт `chore(p11d): srd spell data, verdicts, coverage and docs for 11d-1`.

**Після 11d-1:** гейти, Opus-рев'ю, `/simplify`, злиття в локальний main за «так» власника. Нова сесія для 11d-2.

---

## 11d-2 (сесія 2)

**Очікувано після 11d-2:** spells **281/43/0/16** (FULL 86,7 %, F+P 100 %); feats 20/0/1.

### Task 16: A-SIGHT, A-ACTSAVE, A-ONSUCCESS

**Files:** `schema/kinds.ts` (`CONDITION_ENDS_ON` += `'outOfSight'`), `applyCondition.saveEnds.{when,by}`, `endsMinFeet`, `systems/d20/rules/saves/save-ends.ts` (LOS через `seesFrightSource`), дія «повторити рятівку» за зразком escape (`systems/d20/rules/actions/grapple/escape.ts`, наявна кнопка), `spells/model/schema.ts` (`resolution.save.onSuccessEffects`), `outcome-save.ts`, `scripts/srd/overrides/spells.ts` (fear, eyebite, irresistible-dance), i18n, OpenAPI, `whats-new.ts` (повтор рятівки дією).

- [ ] fear: ціль у LOS кастера наприкінці ходу → рятівки немає; поза LOS → рятівка; грант flee знімається з frightened.
- [ ] eyebite Panicked: ≥ 60 фт і не бачить → стан знято; Asleep будить `allyHelp`; повторне наведення на ту, що встояла, → відмова.
- [ ] irresistible-dance: авто-рятівки немає; дія «повторити» → кидок Wis; успіх на касті → `speed −100%` до кінця наступного ходу.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d2): sight-bound saves, action saves, on-success effects`.

### Task 17: A-REVEAL, A-MASK, A-FLOOR, A-NOREST, PK-LINK

**Files:** `flag revealed.to`, `battle/vision/sight.ts` (`isRevealed(…, viewer?)` + виклики з відомим глядачем), `flag creatureTypeAs` + `battle/spell/target-filter.ts:57` + `registry/conditions.ts` (рядок CT), `systems/d20/rules/ability-effects.ts:56` + `dice/roll-mods.ts` (floor для `check`, `checkAbility`), прапорець `noRestBenefit` + флоу відпочинку, `linked-condition.ts` (якір — грант із `saveEnds`), `scripts/srd/overrides/*` (mind-spike, arcanists-magic-aura, glibness, dream, phantasmal-killer), i18n, OpenAPI.

- [ ] mind-spike: невидима ціль видима кастеру й не може сховатися від нього; для інших — невидима.
- [ ] arcanists Mask «fey»: `hold-person` (humanoid) не наводиться; фільтр типу бачить fey.
- [ ] glibness: Cha-перевірка з кидком 4 → 15; Str — 4.
- [ ] dream: провал → відпочинок без відновлення, прапорець знято.
- [ ] phantasmal-killer: Disadv на атаки й перевірки (не frightened, рух вільний); провал рятівки кінця ходу → 4d10; успіх → кінець.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d2): source-only reveal, type mask, check floor, rest denial`.

### Task 18: calm-emotions (A-INDIFF, A-OPT-SUPPRESS) + FALL-1, GRANT-MOVE-COST, SUMMON-COUNT

**Files:** маркер `indifferent` + `battle/attack/assert-allowed.ts:29`, `battle/spell/targeting/resolve.ts:274` (гілка `charmed` зі scope = бік), `schema-grants.ts` (`SuppressConditionsSchema` в опціях `chooseOne`; `GRANT_CAST_COSTS` += `movement`, `moveFeet`), `grant-cast.ts` (списання руху), `dealDamage.fall` + прапорець `noFallDamage` (читач `deal-damage`), `summonInline.count` (`number | {ability}`) + `battle/summon/inline-summon.ts`, `scripts/srd/overrides/*` (calm-emotions, feather-fall, reverse-gravity `fall`, tree-stride, animate-objects), i18n, OpenAPI.

- [ ] calm-emotions опція 1: імунітет + придушення charmed/frightened; опція 2: ціль не атакує бік кастера; шкода їй або видимому союзнику → стан знято; придушення не діє в опції 2.
- [ ] feather-fall: реакція на 5 союзників; падіння reverse-gravity — 0 шкоди для них.
- [ ] tree-stride: 10 фт руху → телепорт ≤ 500 фт, раз за хід; руху < 10 — відмова.
- [ ] animate-objects у кастера з Int +4 → 4 об'єкти; `count` числом — як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d2): indifference, fall damage, movement-cost casts, ability-based summon count`.

### Task 19: зони-1 — ZONE-NOTELEPORT, ZONE-SPELLBLOCK, D20-MISSILE

**Files:** `zone-schema-factory.ts` (`blocksTeleport`, `blocksSpells`), Create `battle/spell/zone-teleport.ts` (`teleportBlocked(map, from, to, who)` за зразком `barrierBlocks`), виклики в `teleportSelf`/`push teleport`/`leaveMap`, `zone-missile.ts` (узагальнити до `lineBlockedByZones(kind)`), `spell/targeting` (виклик), d20 дальня атака (виклик `missileBlockedBy` для `ammunition`/`thrown`), `scripts/srd/overrides/*` (forbiddance, private-sanctum, tiny-hut, wind-wall; hallow, forcecage, magic-circle — поле `blocksTeleport` без метрики), i18n, OpenAPI.

- [ ] forbiddance: телепорт у зону → відмова; з `save:'charisma'` (forcecage) → кидок.
- [ ] tiny-hut: ворожий fire-bolt ззовні в купол → відмова; заклинання 4-го рівня з `maxLevel 3` → проходить.
- [ ] wind-wall: d20 стріла крізь лінію → промах; меч — ні; WFRP — як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d2): teleport-blocking and spell-blocking zones, d20 missile walls`.

### Task 20: зони-2 — ZONE-DISPERSE, ZONE-BURN, ZONE-DRIFT-CHOICE

**Files:** `zone-schema-factory.ts` (`gas`, `burnsOn`, `move.steer`), мап-ефект `disperseZones` (`MAP_EFFECT_SCHEMAS`, дозволений у `chooseOne` як `setWeather`), `battle/spell/zone-schedule.ts:227` (збережений напрям), шкода вогнем шаблоном → `burnsOn` (точка застосування шаблону), `scripts/srd/overrides/*` (create-or-destroy-water, web, incendiary-cloud; тег `gas` для fog-cloud, stinking-cloud, cloudkill, incendiary-cloud), i18n, OpenAPI.

- [ ] create-or-destroy-water «знищити туман» → клітинки fog-cloud у кубі зникають; не-газова зона лишається.
- [ ] web + fire-bolt по клітинці павутини → клітинки зняті, 2d4 fire тим, хто там.
- [ ] incendiary-cloud: кастер задає напрям (free раз за хід) → drift іде туди; без `steer` — від кастера, як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d2): dispersible gas zones, burning webs, steerable drift`.

### Task 21: ILL-1 — рушій ілюзій

**Files:** Create `lib/utils/spells/model/zone-illusion-schema.ts` (`illusion`, `seenThroughBy`, `revealOnTrigger`; спред у `zone-schema-factory.ts`), d20-дія Study (`systems/d20/rules/actions/{keys,registry,run/handlers}.ts`; `rollCheck` investigation проти DC заклинання), Create `lib/utils/battle/vision/illusion.ts` (`illusoryCellsFor(map, viewer)`), `vision/shadowcast.ts`, `tiles/derive.ts` (ігнор ілюзорних `blocksSight`/`obscured` для глядача з `seenThroughBy` або truesight), вхід у зону → автододавання (точка `onEnter`), `revealOnTrigger`, кнопка Study у панелі дій, `whats-new.ts` + `messages/*/whatsNew.json`, хінт довідки, i18n, OpenAPI.

- [ ] Study успіх → глядач у `seenThroughBy`; зір крізь зону для нього; для союзника, що не вивчав, — блок.
- [ ] Truesight бачить крізь без Study; глядач без `seenThroughBy` — `derive`/`shadowcast` байт-у-байт як раніше (снапшот).
- [ ] Вхід у зону → автододавання; прихована зона з `revealOnTrigger` з'являється на тригері.
- [ ] Туман бою: сторона бачить крізь, лише якщо її учасник у `seenThroughBy`.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d2): illusion zones with study action`.

### Task 22: ILL-1 — рядки + phantasmal-force

**Files:** `scripts/srd/overrides/*` (minor-illusion, silent-image, major-image, programmed-illusion — `illusion`; phantasmal-force — ефект на цілі + `dot.tick:'sourceTurnStart'` 2d8 psychic, Study на собі знімає), `schema/effects-state.ts` (`dot.tick` += `'sourceTurnStart'`), `registry/effects/hp-dot.ts` (тик на старті ходу джерела), Study по ефекту на собі (`run/handlers.ts`), i18n, OpenAPI.

- [ ] phantasmal-force: на старті ходу кастера ціль отримує 2d8 psychic; Study ціллю (успіх) → ефект знято; dot без нового `tick` — як раніше.
- [ ] major-image: рух зони дією на 120 фт; Study розвіює для глядача.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11d2): illusion spells and phantasmal force`.

### Task 23 (контролер): дані, вердикти, метрика, документація 11d-2

**Files:** як T15 + `docs/architecture/{abilities,battle,map-modes}.md` (зони, ілюзії, Study), `docs/STATUS.md`.

- [ ] Вердикти: 24 рядки → FULL (спека §7.3), ключі P-рядків — §7.4.
- [ ] **Замір:** `pnpm content:coverage --template srd-5.2` → spells **281/43/0/16**, feats **20/0/1**. Розбіжність > ±2 — перелік у звіт.
- [ ] Тести пакета, coverage, openapi → PASS. Коміт `chore(p11d2): srd spell data, verdicts, coverage and docs for 11d-2`.

**Після 11d-2 (контролер):** гейти, Opus-рев'ю, `/simplify`, `git mv` спеки й плану в `docs/archive/superpowers/` у коміті злиття, злиття за «так» власника, без push (`feedback-no-push-until-epics`), публікація шаблонів — у кінці епіку; живий прогін: stinking-cloud, dominate, weird, searing-smite, globe, grappler, fear, wind-wall, silent-image + Study.

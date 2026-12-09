# Покриття здібностей 11c — таланти Grim — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`. Спільні правила виконавців — `.superpowers/sdd/2026-12-08-ability-coverage-p11c-grim-talents/implementer-common.md`, ledger — `progress.md` у тій самій теці. Агенти (Sonnet) запускають лише точкові тести (`pnpm test:related <files>` / `pnpm test:run <file>`) і `pnpm exec eslint --fix <touched>`. Заборонено: повний `test:run`, repo-wide `tsc`/`pnpm lint`, `git stash/reset/checkout/clean`, push. Коміт — наприкінці кожної задачі. Робота лише в `../dnd-tracker-p11c`: 11c-1 на `feat/ability-coverage-p11c`, 11c-2 на `feat/ability-coverage-p11c2` від main після злиття 11c-1. Фінальні гейти (повний `test:run`, `tsc`, `cycles`, ратчети, lint за теками) запускає контролер.

**Goal:** закрити рядки талантів Grim з межі README §4: модифікатори тестів, бойовий S-пакет, магічний S-пакет і розвиток (11c-1); вибір заклинань, сила раз на сесію, бойові опції, рельєф, темрява (11c-2).

**Spec:** `docs/superpowers/specs/2026-12-08-ability-coverage-p11c-grim-talents-design.md`. Там схеми (§4, §6), перевикористання (§2), ліміти розміру (§3), UI (§5) і дані за рядками (§7). **Вхід:** `docs/superpowers/research/2026-12-06-p11c-grim-talents-recount/` (канон за рядком — у `group-*.md`).

## Global Constraints

- **Міграцій БД немає.** Нових HTTP-маршрутів немає. Учасники змінюються лише в наявних пайплайнах (`runBattleMutation`, дельти).
- **Ядро не називає систем.** Ядрові зміни — лише TER-1 (`biome`, `terrain`). Ратчети систем, i18n, кирилиці, розміру й `ui-scale` лише зменшуються. Якщо задача без росту не виконується, бюджет не піднімається: виконавець пише в звіт «budget request» з числами.
- **Новий тип ефекту WFRP** = Zod-схема в новому `systems/wfrp/rules/ability-effects-talent.ts` (`WFRP_TALENT_EFFECT_SCHEMAS`, спред у `WFRP_EFFECT_SCHEMAS`) + рядок реєстру в новому `ability-effect-rows-talent.ts` (спред у масив `ability-effect-rows.ts`, 487 — не росте) + запис у таблиці валідатора `scripts/templates/systems/wfrp/feat-effects.ts` (VAL-1) + i18n `messages/{uk,en}/wfrpRegistry.json`.
- **Новий `TALENT_KINDS`** = значення в `trait-kinds.ts` + `effects.wfrpTalent.options.talent.<kind>` в обох локалях + гачок у рушії + тест.
- **Ліміт 500:** `mitigate.ts` (469), `psychology.ts` (461), `melee.ts` (415), `apply.ts` (382) ростуть хіба що на рядок виклику. Логіка — у нових файлах (спека §3). `lib/utils/abilities/schema/effects.ts` 803/803 не росте.
- **Дані рядка** (`data/templates/grim-d100/feats.json`) оновлює задача, що дає йому механіку. Тест пакета (`systems/wfrp/__tests__/scripts/templates/wfrp-pack.test.ts`) має пропускати рядок. Зміна `description`/`name` → той самий запис у `data/templates/grim-d100/i18n/uk.json` (`en` + `text`), перевірка — `pnpm template i18n status grim-d100 uk`. Вердикти й метрику оновлює лише остання задача половини.
- Помилки WFRP — у `WFRP_ERRORS` + `messages/*/wfrpErrors.json`. Коментарі англійською, мінімальні. JSON-поля необов'язкові й зворотно сумісні. UI — DS-правила `.claude/rules/components.md` (спека §5).

## Review Focus

1. SIT-1: ефект із `when` без збігу ситуації не дає нічого — ні на аркуші, ні в бою, ні в даунтаймі. Ефект без `when` поводиться байт-у-байт як раніше.
2. COND-1: охорона без `rng` не кидає тест. `reduce` до 0 не знімає Momentum. `encounter` — лише перше накладання.
3. TAL-1: ручний Frenzy без таланту відхиляється і в UI, і на сервері. `inFighter` чіпає лише захисний бонус довшої зброї.
4. CMD-1/RES-1: кеш `talentStats` перераховується в кожному писачі `talents`. Бій не рахує T двічі.
5. ADV-1: ціна клієнта = ціна сервера (спільна чиста функція). `magicResistance` виключає Channelling і магічні таланти в обидва боки.
6. 11c-2: Lore Casting-бекфіл лише додає. OPT-3 не ламає `requireOwnTurnActor` для решти дій. d20-карта без `biome` — як раніше.

---

## 11c-1 (сесія 1)

**Очікувано після 11c-1:** 77/55/82/32 → **189/8/20/28** (рядків 245, знаменник 217, FULL 87,1 %, F+P 90,8 %).

### Task 1: SIT-1 рушій — `when`, баг безумовного бонусу, групи, валідатор (VAL-1)

**Files:** `systems/wfrp/rules/percentile/test-groups.ts` (`WFRP_SITUATIONS`, `SHEET_SITUATIONS`, групи `fear`, `resistPoison`, `resistDisease`), `ability-effects.ts` (`wfrpTestMod.when?`), `percentile/test-bonus.ts` (`WfrpTestRef.situations?`, фільтр `when`), `traits/psychology.ts` (`FEAR_REF` аргументом у `selfTest` страху/жаху), `server/battle/momentum-mutation.ts` (Leadership `groups:['inCombat']`), `downtime/mods.ts` (+ `endeavours.ts`: earn через Charm заявляє `begging`), `sheet-test/extra.ts` (`situations`), `sheet-test/{index,types}.ts` (`ref.situations`, результат/лог `situations`), Create `ability-effects-talent.ts`, `ability-effect-rows-talent.ts`, рядок `wfrpTestMod` (`select when`, `describe`), Create `scripts/templates/systems/wfrp/feat-effects.ts` (таблиця дозволених видів, `wfrpReroll` додано) + `validate.ts` кличе її, i18n `gameTerms.wfrpSituations.*`. Tests: `systems/wfrp/__tests__/rules/percentile/test-bonus.test.ts`, `sheet-test-mod.test.ts`, тест даунтайм-модів, `wfrp-pack.test.ts`.

- `situationMatches(effect, ref): boolean` — `!effect.when || ref.groups?.includes(when) || ref.situations?.includes(when)`.

- [ ] **Регресія бага:** носій `cool adv when fear`. Звичайний Cool-тест на аркуші → 0 Advantage; тест страху в бою → +1; Cool з `situations:['fear']` на аркуші → +1.
- [ ] Ефект без `when` → результат `wfrpTestBonus` такий самий, як до змін (снапшот на 3 наявних даних).
- [ ] Даунтайм: `endurance adv when longJourney` на `tend` → 0; earn через Charm → `begging` зараховано.
- [ ] `parseWfrpSheetExtra`: `situations` ≤ 10 і ∈ `SHEET_SITUATIONS` → OK; `magick` або невідомий ключ → `undefined`.
- [ ] Валідатор: талант із `wfrpReroll` → OK; невідомий вид → issue з переліком; `when:'nope'` → issue.
- [ ] `pnpm test:related <touched>` → PASS. Коміт `fix(p11c): situational test mods, fear and combat groups, feat effect table`.

### Task 2: SIT-1 UI + UNITS-1 + дані груп A/B/C із ситуаціями

**Files:** `characteristics/sheet-block.ts` (`situational`), Create `systems/wfrp/hooks/useSheetSituations.ts` (+ barrel), Create `systems/wfrp/ui/sheet-roll/SituationPicker.tsx`, `ui/RollDialogBody.tsx`, `ability-effects.ts` (`unitsSl?`), Create `percentile/units-sl.ts` (`unitsSlOf`; `downtime/roll.ts` переходить на нього), `test-bonus.ts` (`unitsSl` OR), `sheet-test/index.ts` (`unitsUsed`), `downtime/mods.ts`, i18n `rest.sheetRoll.situations.*`, `rest.sheetRoll.unitsUsed`. Дані (спека §7.1): усі A-рядки з `when`/`unitsSl`, seasoned-tradesman ×3, dutiful-aide, face-changer, memory-palace, jack-of-repairs, hardened-against-cold, feline-landing, supple-frame, seasoned-reveller, stacked-deck. Tests: `systems/wfrp/__tests__/ui/SituationPicker.test.tsx` (happy-dom), хук, `sheet-test-mod.test.ts`, `downtime/roll` тест.

- [ ] Аркуш героя з alms-charm: діалог Charm показує «Panhandle — жебракування»; діалог Cool — нічого; блок прихований, якщо записів немає.
- [ ] Галочка → `extra.situations:['begging']` → +1 Advantage; знята → 0. Результат показує «Обставини».
- [ ] `unitsSl`: успіх, кидок 37, SL 1 → SL 7, `unitsUsed`; провал → SL без змін; даунтайм `trade:smith` → те саме через спільний хелпер.
- [ ] seasoned-tradesman: `wfrpDowntimeMod` прибрано; даунтайм-ендевор дає units, як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c): situation picker in sheet rolls, units die test mods`.

### Task 3: COND-1/CG-1 + Resolute

**Files:** `ability-effects-talent.ts` (`wfrpConditionGuard`), Create `conditions/guard.ts`, `conditions/apply.ts` (два виклики), `state.ts` (`guardUsed` + скидання з новим боєм), `trait-kinds.ts` (`resolute`), передача `rng` у виклики `applyWfrpConditionTo`, де він є (атака, крит, закляття, DM-стан, тики — 17 файлів, `grep`), `feat-effects.ts`, рядок реєстру, i18n `battleWfrp.log.{conditionReduced,conditionAvoided,resoluteKept}`. Дані: hard-head, slow-to-bleed, stout-heart, stubborn-grit, spring-back, danger-sense, grim-resolve.

- `guardCondition(p, input): { levels: number; avoided: boolean; participant; messages }`.

- [ ] stout-heart: перший Broken 2 → 1; другий у тому ж бою → 2; новий бій → знову −1.
- [ ] slow-to-bleed (`always`): Bleeding 1 → не ставиться, Momentum лишається; Bleeding 2 → 1.
- [ ] spring-back: Prone, `rng` preset успіх → стан не ставиться, лог; провал → Prone; без `rng` → Prone без тесту.
- [ ] danger-sense: DM ставить Surprised (`system-condition-mutation`) → тест Intuition.
- [ ] grim-resolve: стан накладено, Cool успіх → Momentum лишився; провал → втрачено.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c): condition guards and resolute`.

### Task 4: атака — ATK-1, ATK-2, DMG-1 і vital-strike

**Files:** `ability-effects-talent.ts` (`wfrpAttackModFloor`, `wfrpWeaponFlaw`, `wfrpDamageBonus`; `ATTACK_MOD_KEYS`), `combat/attack-mods/index.ts` (постпрохід floor), Create `combat/attack-mods/floors.ts`, `resolve-attack/setup.ts` (dangerous), `combat/extract-attacks.ts` (reload), Create `combat/damage-bonus.ts` + виклик у `mitigate.ts` (режим атаки в `MitigateCtx`), `feat-effects.ts`, рядки реєстру, i18n. Дані: crack-marksman, long-shot, measured-blow, pinpoint-shot, tight-quarters-fighter, powder-hand, swift-reload, heavy-hitter, reckless-rush, telling-shot, vital-strike.

- [ ] long-shot: Long −1 → 0; Extreme −2 → −1; без таланту — як було.
- [ ] measured-blow: Called Shot −2 → −1; з Advantage → 0. pinpoint-shot з `aim` на ціль → 0.
- [ ] crack-marksman: cover і prone → 0. tight-quarters: `enclosed` → 0.
- [ ] powder-hand: Dangerous не спрацьовує для групи Blackpowder; для Bow — спрацьовує. swift-reload: Reload 2 → 1, Reload 1 → 0 (без перезарядки).
- [ ] heavy-hitter: melee +1, з Advantage +2; ranged +0. reckless-rush: charge +2. telling-shot: ranged +1, Partial ігнорується; Weakpoints — лише з Impale.
- [ ] vital-strike: крит → два кидки, кращий (preset).
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c): attack penalty floors, weapon flaws, damage bonus`.

### Task 5: TAL-1 — бойові таланти-прапорці

**Files:** `trait-kinds.ts` (`combatMaster, frenzy, flee, feint, furiousAssault, slayer, reversal, inFighter, flagellant`), `traits/size.ts` (`outnumberWeight`), `hooks/usePsychologyPanel.ts` + `server/battle/frenzy-mutation.ts` (гейт, `WFRP_ERRORS.FRENZY_NO_TALENT`), `server/battle/{flee,disengage}-mutation.ts`, `percentile/fortune.ts` (`WfrpAttackMods.feint`) + `ui/battle/AttackModsPicker.tsx`, `resolve-attack/melee.ts` (Intuition-захист, slayer, reversal — через `steps/`), `combat/momentum.ts` (`secondAttackBlocker`), `combat/defence.ts` (`attacker` у сигнатурі, `inFighter`), `combat/crit-effect.ts` (flagellant), i18n. Дані: battle-press, blood-fury, bolt-for-it, false-attack, flurry-strike, giant-s-bane, turn-the-tables, penance-bearer, short-blade-trick, field-commander (`wfrpTalent warLeader`).

- [ ] battle-press: носій рахується за двох при outnumbering.
- [ ] Frenzy: герой без таланту — кнопки немає, мутація → 409; з `frenzy` або `wfrpPassion frenzy` — працює.
- [ ] bolt-for-it: Flee без Broken; Disengage дає +Move до бюджету.
- [ ] false-attack: `feint` видно лише з Momentum у нападника й без нього в цілі; ціль захищається Intuition.
- [ ] flurry-strike: друга атака без двох рук після влучання, раз за раунд. giant-s-bane: Charge від більшого → Momentum носію.
- [ ] turn-the-tables: програв Opposed, але тест успішний → Momentum лишився. short-blade-trick: захисник із довшою зброєю не отримує бонус. penance-bearer: штрафи крит-ран ігноруються (крім ампутації); з Frenzy — Frenzy без тесту на Wound.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c): combat talent flags`.

### Task 6: IMM-1, HEAL-1, CMD-1

**Files:** `ability-effects-talent.ts` (`wfrpFearless`), Create `traits/fearless.ts`, `traits/psychology.ts` (вираз у `pickThreat`), `ability-effects.ts` (`wfrpDowntimeMod.healWounds?`), `downtime/heal.ts`, `downtime/endeavours.ts`, `downtime/plan-period/plan-hero.ts`, `characteristics/{keys,schema}.ts` (`talentStats?`), Create `characteristics/talent-stats.ts` (`withTalentStats`), `characteristics/derive.ts` (`woundsMax`/`woundsBreakdown`), `server/advance-handler.ts`, `server/draft/create-wfrp-draft.ts` + інші писачі `talents`, Create `scripts/templates/systems/wfrp/backfill-talent-stats.ts` (`--dry-run`), i18n. Дані: unafraid ×6, fast-mender, hale-constitution.

- [ ] unafraid-beasts: Fear і Terror від юніта `creatureType Beasts` не тестуються; від Raiders — тестуються.
- [ ] fast-mender: daily recovery успіх → +2; провал → +0; Heal-ендевор на носія → +2.
- [ ] hale-constitution ранг 1: `talentStats.charMods.t = 5`, Wounds з TB+1 (за формулою). Бій: TB не подвоюється. Undo таланту → кеш 0.
- [ ] Бекфіл `--dry-run` на фікстурі: герой без кешу → план запису; повторний запуск → нічого.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c): fearless groups, wound healing bonus, talent stat cache`.

### Task 7: C S-пакет — CAST-1, CORR-1, DT-1, TG-1

**Files:** `trait-kinds.ts` (`instinctiveDiction, aethyricAttunement, holyHatred, pureSoul`), `traits/talents.ts` (`talentCount`), `magic/miscast.ts`, `magic/spell-damage.ts`, `corruption/threshold.ts` + читачі (`corruption-handler.ts`, `plan-grant.ts`, `sheet-block.ts`), `ability-effects.ts` (`coinsMult?`), `downtime/{endeavours,types}.ts` (`params.criminal`) + UI ендевору (`systems/wfrp/ui/…downtime…`, перемикач `SwitchField`), `conditions/end-test.ts`, `downtime/ailments.ts`, i18n. Дані: clean-incantation, steadied-weave, wrathful-prayer, untainted-soul, lawless-earner, hardened-against-plague, hardened-against-poison.

- [ ] clean-incantation: minor-кидок 15 → −5 → miscast немає; 45 → рядок 25; Major без змін.
- [ ] steadied-weave ранг 1: minor двічі, кращий; major — один; ранг 2 — і major двічі.
- [ ] wrathful-prayer: miracle +2 Wounds; arcane — ні.
- [ ] untainted-soul: поріг ×2 на аркуші й у плані порчі.
- [ ] lawless-earner: earn успіх + `criminal` → монети ×2; без `criminal` → ×1.
- [ ] hardened-against-poison: тест кінця Poisoned з Advantage; без таланту — як раніше. plague: festering-тест з Advantage.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c): miscast and prayer talents, pure soul, criminal income, resist groups`.

### Task 8: ADV-1 + EXCL-1

**Files:** `ability-effects-talent.ts` (`wfrpAdvanceMod`), `ability-effects.ts` (`wfrpTestMod.exceptSpec?`), `test-bonus.ts` (`exceptSpec`), Create `rules/advancement/talent-mods.ts` (`purchaseModsOf`), `advancement/{plan,career}.ts` (`mods`, помилка `EXCLUDED`), `trait-kinds.ts` (`magicResistance`), `server/advance-handler.ts` (`loadFeatsById`), `ui/AdvancementTab.tsx` + `ui/advancement/AdvanceSections.tsx`, `WFRP_ERRORS.ADVANCE_EXCLUDED`, i18n. Дані: artist ×4 (`sl:1` → `advantage` + `wfrpAdvanceMod {skill:'art:<x>', inCareer}`), gifted-craftsman ×6, tongue-for-tongues (maxRank 1, опис), spell-ward.

- [ ] gifted-craftsman-smith поза кар'єрою, canon5e: `trade:smith` купується за кар'єрною ціною; без таланту → `ADVANCE_OUT_OF_CAREER`.
- [ ] tongue-for-tongues: `language:x` коштує 50 за будь-який крок; Advantage на `language:x`, але не на `language:magick` (каст без бонусу).
- [ ] spell-ward: купівля Channelling або таланту з `wfrpSpellList` → `EXCLUDED`; маг купує spell-ward → `EXCLUDED`.
- [ ] Клієнт: `AdvanceSections` показує ту саму ціну (спільний тест цін).
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c): talent advance modifiers and magic resistance exclusion`.

### Task 9: дані без механіки, вердикти, метрика, документація 11c-1

**Files:** `feats.json` (D-рядки: 13 `NARR`-ключів без змін даних; seasoned-reveller; field-bandager `heal adv`; born-swimmer `swim adv`; saddle-hardened `ride adv`; описи helm-craft, trouble-sniffer, simmering-fury, saddle-hardened, dutiful-aide; прибрати patron-s-boon-forge-fathers з `feats.json`, `icons.json`, `i18n/uk.json`), `verdicts.json`, `lib/onboarding/whats-new.ts` + `messages/*/whatsNew.json` (ситуації в кидку), `docs/architecture/{abilities,rule-systems}.md`, `docs/STATUS.md`.

- [ ] Вердикти: 112 → FULL, 8 → PARTIAL (спека §7.1), NARR: lip-reader, tail-master, quibbler, always-ready, roadside-brewer; 9 нечесних NARR → за механікою; ключі зі спеки §7.1.
- [ ] `pnpm template i18n status grim-d100 uk` → без прогалин.
- [ ] `pnpm content:coverage --template grim-d100` → **189/8/20/28**. Якщо розбіжність більша за ±2, перелік рядків — у звіт.
- [ ] Тести пакета й coverage → PASS. Коміт `chore(p11c): grim talent data, verdicts, coverage and docs for 11c-1`.

**Після 11c-1 (контролер):** гейти, Opus-рев'ю, `/simplify`, злиття в локальний main, нова гілка `feat/ability-coverage-p11c2`, нова сесія.

---

## 11c-2 (сесія 2)

**Очікувано після 11c-2:** **214/2/1/28** (FULL 98,6 %, F+P 99,5 %); spells 180/29/9/34. Мінімум для цілі NONE ≤ 10 — 10 з 19 N-рядків.

### Task 10: SPELL-1 — вибір заклинань талантом

**Files:** `ability-effects-talent.ts` (`wfrpSpellPick`), Create `rules/magic/spell-picks.ts` (`spellPicksOf`), `ui/spells/KnownSpellsEditor.tsx` (+ хук у `systems/wfrp/hooks/`), PATCH-валідація `knownSpells` гравця (WFRP-гачок сервера персонажа), `feat-effects.ts`, i18n. Дані: minor-gift (Cantrips ×3), wild-spark (`School of *` + `Thornwitchery` ×1).

- [ ] minor-gift: редактор «Minor Gift 0/3», лише Cantrips; після 3 селект схований.
- [ ] Гравець PATCH 4-те petty поза пулом → 409; DM → OK. Старі ручні `knownSpells` лишаються «поза пулом».
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c2): talent spell picks`.

### Task 11: SPELL-2 — заклинання за XP і Lore Casting

**Files:** `advancement/plan.ts` + `undo.ts` (`kind:'spell'`, ціни arcane/petty/witch), `server/progression-schemas.ts`, `server/advance-handler.ts`, `KnownSpellsEditor` (кнопка «Вивчити за XP»), Create `scripts/templates/systems/wfrp/backfill-lore-picks.ts` (`--dry-run`, лише додає), i18n. Дані: lore-casting ×8 (`wfrpSpellPick {count:1, xp:'arcane'}`, опис); dark-weave ×2 — лише якщо власник погодив спеку §11.1.

- [ ] Arcane: 5 відомих → 100 XP, 6 → 200; заклинання поза списком → 400. Undo повертає XP і прибирає заклинання.
- [ ] Petty: 3 → 50, 4 → 100. Witch: 1 → 200, 2 → 300.
- [ ] Бекфіл на фікстурі: герой із lore-casting-embers отримує весь список у `knownSpells`; повторний запуск → нічого; нічого не видаляється.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c2): spells for xp, lore casting picks, additive backfill`.

### Task 12: ONCE-1 — сила раз на сесію

**Files:** `ability-effects-talent.ts` (`wfrpSessionPower`), `rules/session.ts` (скидання `sessionUsed`), `sheet-test/{extra,index}.ts` (`extra.power`), Create `ui/sheet-roll/SessionPowerPicker.tsx` + хук, `server/battle/condition-test-mutation.ts` (`power`), `state-parts.ts` (`sessionUsed` у `persistAlways`), i18n. Дані: focused-mind, hardened-against-cold/plague/poison.

- [ ] focused-mind: тест −2 SL і disadvantage → 0 і normal; повторно в ту ж сесію → 409; після `session` — знову доступно.
- [ ] hardened-against-poison: ручний тест кінця Poisoned у бою з `power` → авто-успіх, `sessionUsed` збережено після бою.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c2): once-per-session talent powers`.

### Task 13: RES-1 + DARK-1

**Files:** `ability-effects-talent.ts` (`wfrpFortuneMax`), `characteristics/talent-stats.ts` (`fortune`), `characteristics/keys.ts` (`fortuneMax`), Create `combat/attack-mods/light.ts` + `SOURCES`, i18n. Дані: fortune-s-favour, deep-sight, twilight-eyes.

- [ ] fortune-s-favour ранг 2 → max Fortune +2 у пулі, на аркуші й після `session`.
- [ ] Ціль у темряві: атака з disadvantage; з darkvision у межах дальності — без; мапа без світла — без змін.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c2): luck talent and darkness penalty`.

### Task 14: DR-1 + CAST-2

**Files:** `trait-kinds.ts` (`drilled`, `warWizard`), `server/battle/disengage-mutation.ts`, `server/battle/momentum-mutation.ts` (режим `drilled`), WFRP-гачок касту (Free Action за Momentum, `noMagicThisTurn`), `scripts/templates/systems/wfrp/spells-grants.ts` (`WfrpTalentSchema` у `MISC_GRANT_SCHEMAS`), панелі Momentum і касту, i18n. Дані: formation-drill, battle-weaver; `spells.json` steadfast-ranks (`note` → `wfrpTalent drilled`).

- [ ] Союзник Engaged з ворогом, якого покриває drilled-носій → вільний Disengage; ворог не покритий → звичайний тест.
- [ ] Носій втрачає Momentum → суміжні drilled-союзники отримують Momentum.
- [ ] battle-weaver: Action витрачено, CN 4 → каст за Momentum; CN 6 → відмова; після касту channel цього ходу → відмова.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c2): drilled ranks and war wizard`.

### Task 15: OPT-2 + OPT-4

**Files:** `trait-kinds.ts` (`beatBlade, disarm, distract, inFighting`), Create `resolve-attack/steps/trade-damage.ts`, `conditions`/`tables/schema.ts` (`MARKER_KEYS` += `beaten`, `distracted`), `combat/defence.ts`, `combat/momentum.ts` (`withMomentum` і `distracted`), Create `server/battle/talent-action-mutation.ts` (шаблон `intimidate-mutation`), `AttackModsPicker` («пропонувати обмін»), UI-кнопка дії, i18n. Дані: blade-bind, weapon-wrest, diversion, short-blade-trick.

- [ ] blade-bind «так» → шкода 0, ціль лише Dodge, атаки по ній з Advantage до кінця наступного ходу нападника; більша ціль → без питання.
- [ ] weapon-wrest: margin 3 → без питання; 4 → «так» → `disarmed`.
- [ ] diversion: виграв Opposed → ціль втратила Momentum і не здобуває його до кінця ходу носія; витрачається Move.
- [ ] short-blade-trick: виграв → стан `inFighting`, довга зброя як Improvised; вихід за Momentum.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c2): damage trades, distract and in-fighting`.

### Task 16: OPT-3 — реакції (порядок Riposte → Reaction Strike → Fast Shot → Relentless)

**Files:** `trait-kinds.ts` (`riposte, reactionStrike, fastShot, relentless`), Create `resolve-attack/steps/riposte.ts`, `resolve-attack/melee.ts` (виклики), `turn/round-order.ts` (Fast Shot до першого ходу), Create `server/battle/fast-shot-mutation.ts`, вікно реакцій (`lib/server/battles/mutations/counter-window/`) для Relentless, i18n. Дані: counterstrike, charge-stopper, quick-draw, dogged-pursuit.

- [ ] Riposte: захисник виграв Opposed → нападник отримує шкоду парирувальною зброєю.
- [ ] Reaction Strike: Charge на носія → тест Initiative, успіх → атака носія до атаки нападника; раз за раунд.
- [ ] Fast Shot: не Engaged, Pistol заряджений → постріл до першого ходу; на своєму ході атака → відмова.
- [ ] Relentless: ворог Disengage від носія → вікно; успіх Athletics → +Move.
- [ ] Якщо Fast Shot або Relentless не вкладаються — DONE_WITH_CONCERNS, рядки лишаються N.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c2): riposte, reaction strike, fast shot, relentless`.

### Task 17: TER-1 — біом карти

**Files:** Create `lib/constants/map-biomes.ts`, `types/battle-grid.ts` (`biome?`), `lib/utils/abilities/schema/effects.ts` (`terrain?` без росту; інакше схема прапорця в окремий файл), `lib/utils/battle/grid/{edges,path}.ts`, редактор карти (вибір біому, `SelectField`), `feat-effects.ts` (`flag ignoreDifficultTerrain`), i18n `maps.json`. Дані: terrain-strider ×6.

- [ ] terrain-strider-woodland на карті `woodland` → difficult-клітинки без штрафу; на `desert` → зі штрафом.
- [ ] d20 прапорець без `terrain` → як раніше; карта без `biome` → як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11c2): map biome and terrain-bound striding`.

### Task 18: вердикти, метрика, документація 11c-2

**Files:** `verdicts.json` (talents і spells steadfast-ranks), `lib/onboarding/whats-new.ts` + `messages/*/whatsNew.json` (вибір заклинань, сила сесії), `docs/architecture/{abilities,rule-systems,battle,map-modes}.md`, `docs/STATUS.md`.

- [ ] Вердикти: 25 рядків → FULL (спека §7.2), steadfast-ranks → FULL.
- [ ] `pnpm content:coverage --template grim-d100` → talents **214/2/1/28**, spells **180/29/9/34**. Якщо розбіжність більша за ±2, перелік рядків — у звіт.
- [ ] Тести пакета й coverage → PASS. Коміт `chore(p11c2): grim talent verdicts, coverage and docs for 11c-2`.

**Після 11c-2 (контролер):** гейти, Opus-рев'ю, `/simplify`, `git mv` спеки й плану в `docs/archive/superpowers/` у коміті злиття, деплой лише з «так» власника, публікація шаблону Grim, бекфіли (`talent-stats`, `lore-picks`) на прод лише з «так», живий прогін: ситуація в кидку, stout-heart, unafraid, minor-gift, focused-mind, blade-bind, terrain-strider.

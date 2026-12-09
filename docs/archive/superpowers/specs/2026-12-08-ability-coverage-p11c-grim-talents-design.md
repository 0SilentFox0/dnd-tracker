# Покриття здібностей 11c — таланти Grim — дизайн

Дата: 2026-12-08. 11c-1: гілка `feat/ability-coverage-p11c` (від main `2861c3e88`), робоча тека `../dnd-tracker-p11c`. 11c-2: гілка `feat/ability-coverage-p11c2` від main після злиття 11c-1, та сама тека.

**Вхід:** перерахунок `docs/superpowers/research/2026-12-06-p11c-grim-talents-recount/` (README — межа й рішення власника §5; `group-A.md`, `group-B.md`, `group-C.md` — рядки, канон, дизайни; id можливостей ведуть туди). Канон: `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md`. Метрика: `pnpm content:coverage --template grim-d100`. Вердикти: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` → `grim-d100.talents`. Дані: `data/templates/grim-d100/feats.json` (+ `i18n/uk.json`, `icons.json`, `spells.json`).

**План:** `docs/superpowers/plans/2026-12-08-ability-coverage-p11c-grim-talents.md`.

## 1. Межа, поділ, метрика

Межа — README §4 з рішеннями власника §5 (усі за замовчуванням): 9 нечесних NARR повертаються в знаменник, 5 нових NARR; правило «†»; ручний Frenzy лише з талантом; Fearless діє і проти Terror; рядок Forge-Fathers прибирається; Lore Casting = 1 заклинання + докупівля за XP без відбирання вже вивченого; описи helm-craft і trouble-sniffer виправляються під канон.

| | FULL | PARTIAL | NONE | NARR | рядків | знаменник | FULL % | F+P % |
|---|---|---|---|---|---|---|---|---|
| зараз (перевірено) | 77 | 55 | 82 | 32 | 246 | 214 | 36,0 | 61,7 |
| **після 11c-1** | **189** | **8** | **20** | **28** | 245 | 217 | **87,1** | **90,8** |
| **після 11c-2** | **214** | **2** | **1** | **28** | 245 | 217 | **98,6** | **99,5** |

Ціль епіку для 217: FULL ≥ 174, F+P ≥ 207, NONE ≤ 10. FULL досягається після 11c-1, NONE ≤ 10 — лише після 11c-2. Для цього 11c-2 має закрити щонайменше 10 із 19 NONE-рядків, що лишаться (§7.2).

**Арифметика 11c-1:** +112 FULL (група A 52, група B 38, група C 22). PARTIAL лишаються: stacked-deck, jack-of-repairs, short-blade-trick (до OPT-4), hardened-against-cold/plague/poison (ситуативний Advantage є, авто-успіху ще немає), deep-sight, twilight-eyes (до DARK-1) — 8. NONE: page-turner, 8 OPT-рядків, 6 terrain-strider, minor-gift, wild-spark, focused-mind, battle-weaver, fortune-s-favour — 20. Рядок Forge-Fathers зникає, тож рядків 245.

**Арифметика 11c-2:** +25 FULL (19 N→F, 6 P→F). Лишаються P: stacked-deck (опозиційний перекид), jack-of-repairs (Trade як Basic під час ремонту). Лишається N: page-turner (extended-тести, поза 11c). Якщо Fast Shot і Relentless (OPT-3) відкладуться, буде 212/2/3 — ціль усе одно виконано.

**Побічно в заклинаннях** (11c-2, DR-1): steadfast-ranks P→F, spells 179/30/9/34 → 180/29/9/34.

## 2. Що перевикористовується

| Потреба | Наявне |
|---|---|
| Тест-моди | `wfrpTestMod`, `wfrpTestBonus`/`testKeyMatches`/`WfrpTestRef.groups` (`percentile/test-bonus.ts`), `WFRP_TEST_GROUPS`/`isTestGroup` (`percentile/test-groups.ts`), групи `magick`/`resistMagic`/`corruption`, які рушій уже ставить |
| Кидок на аркуші | `parseWfrpSheetExtra`/`wfrpExtraOf` (`sheet-test/extra.ts`), `rollWfrpSheetTest` (`sheet-test/index.ts`), `SHEET_SLOT` + `wfrpSheetBlock` (`characteristics/sheet-block.ts`), `useSheetFortune` (зразок хука), `RollDialogBody`, `FortunePicker`, `components/ui/checkbox` |
| Units die | `rollDowntimeTest` (`downtime/roll.ts:51`, `max(sl, roll % 10)`), `wfrpDowntimeMod.unitsSl`, `downtimeModsOf` (`downtime/mods.ts`) |
| Стани | `applyWfrpConditionTo` (`conditions/apply.ts`, одна точка; `SystemConditionApply.rng?` уже є), прецедент тесту при накладанні — `applyWfrpConditionShocking` (`conditions/apply-shock.ts`), `selfTest`/`fearTestBase` (`traits/psych-test.ts`), `loseMomentum` |
| Таланти-прапорці | `wfrpTalent` + `TALENT_KINDS` (`trait-kinds.ts`), `hasTalent` (`traits/talents.ts`), `warLeader` повністю працює (`psych-test.ts:27`) |
| Атака | `collectAttackMods` + `SOURCES` (`combat/attack-mods/`), ключі модів `calledShot`/`range.<band>`/`cover`/`prone`/`enclosed`, `WfrpAttackMods` + `AttackModsPicker`, `ctx.crit.negate` (вибір після кидка, `melee.ts:349`), `outnumberWeight` (`traits/size.ts`), `canonDefence` (`combat/defence.ts`), `secondAttackBlocker`/`grantSecondAttack`/`withMomentum` (`combat/momentum.ts`), `wfrpReroll critInflicted` (`mitigate.ts`), Painless (`crit-effect.ts:80`), маркер `disarmed` (`combat/disarm.ts`) |
| Страх | `pickThreat` (`traits/psychology.ts:73`), `inGroup` (`traits/passions/table.ts`), `statblock.creatureType` юнітів (6 груп = 6 Unafraid) |
| Даунтайм | `rollDailyRecovery` (`downtime/heal.ts`), Heal/Earn-ендеворі (`downtime/endeavours.ts`), festering-тест (`downtime/ailments.ts`) |
| Розвиток | `planPurchase`/`careerPrice`/`priceSkill` (`rules/advancement/`), `advance-handler.ts`, `WFRP_ADVANCEMENT.talentGroups`, `loadFeatsById` (`lib/server/systems/kit`), клієнт — `AdvancementTab` уже має `useFeats` |
| Магія | `rollSlot(…, offset)` (`tables/resolve.ts`), `wfrpSpellPower` (`magic/spell-damage.ts`), `PRAYER_KINDS`, `wfrpLearnedSpells` (`server/participant/learned-spells.ts`), `KnownSpellsEditor`, `character.knownSpells` |
| Сесія, порча, Fortune | `onSession` (`rules/session.ts`), `corruptionThreshold` + `sheetEffectsOf` (`server/corruption-handler.ts`), `WFRP_POOLS` (`resource-pools.ts`), `persistAlways` (11b) |
| Бій поза ходом | вікно реакцій (`lib/server/battles/mutations/counter-window/`), шаблон дії-тесту `intimidate-mutation.ts`, `disengage-mutation.ts`/`momentum-mutation.ts`/`flee-mutation.ts`/`frenzy-mutation.ts` |
| Світло й рельєф | `lightAt`/`emittersFor` (`lib/utils/battle/vision/light.ts`, `emitters.ts`), `hasSenseOf` (`vision/sight.ts`), ядровий `flag ignoreDifficultTerrain` (`grid/edges.ts:132`) |
| Валідатор і метрика | `validateFeatAbilities` (`scripts/templates/systems/wfrp/validate.ts`), `MISC_GRANT_SCHEMAS` (`spells-grants.ts:171`), тести `systems/wfrp/__tests__/scripts/templates/wfrp-pack.test.ts`, класифікатор `scripts/content/lib/classify.ts` |

Нове в ядрі: лише `BattleMapConfig.biome?` і поле `terrain?` прапорця `ignoreDifficultTerrain` (11c-2, TER-1). Нейтральні назви, d20 без змін. Решта — у `systems/wfrp`.

## 3. Обмеження розміру (ліміт 500 для `lib`, `components`, `app`, `systems`)

Виміряно на `2861c3e88`:

- `systems/wfrp/rules/ability-effects.ts` — 434. Нові схеми талантів ідуть у новий `ability-effects-talent.ts` (масив `WFRP_TALENT_EFFECT_SCHEMAS`, спредиться у `WFRP_EFFECT_SCHEMAS`). У старому файлі лише поля `wfrpTestMod` (`when`, `unitsSl`, `exceptSpec`), `wfrpDowntimeMod` (`healWounds`, `coinsMult`) і `export` для `WfrpTalentSchema`.
- `systems/wfrp/rules/ability-effect-rows.ts` — 487. Нові рядки реєстру йдуть у новий `ability-effect-rows-talent.ts` за зразком `ability-effect-rows-spell.ts`.
- `combat/mitigate.ts` (469) — DMG-1 у новому `combat/damage-bonus.ts`. У `mitigate.ts` — лише виклик.
- `traits/psychology.ts` (461) — IMM-1 у новому `traits/fearless.ts`. У фільтрі `pickThreat` змінюється один вираз. Група `fear` передається аргументом `ref` у наявні виклики `selfTest`.
- `combat/resolve-attack/melee.ts` (415) — OPT-2/OPT-3 ідуть у `resolve-attack/steps/`.
- `conditions/apply.ts` (382) — COND-1 у новому `conditions/guard.ts`. У `apply.ts` — виклик до обчислення `levels` і перед `loseMomentum`.
- `lib/utils/abilities/schema/effects.ts` — 803 при бюджеті 803. TER-1 змінює рядок прапорця без росту: схема прапорця виноситься в окремий файл, якщо після prettier рядок розростається.
- `scripts/templates/systems/wfrp/validate.ts` (419) і `spells.ts` (889) ратчет не покриває. Але VAL-1 переносить перелік дозволених ефектів таланту в новий `feat-effects.ts`, і далі задачі дописують лише туди.

Очікуваних підняттів бюджетів немає. Якщо задача без росту не виконується, виконавець пише «budget request» у звіт.

## 4. Можливості 11c-1

Формат: **форма → читач → валідатор → i18n → рядки**.

### 4.1 SIT-1 — ситуативний `wfrpTestMod` (і баг безумовного бонусу)

- **Форма.** `wfrpTestMod.when?: WfrpSituation`. Закритий перелік `WFRP_SITUATIONS` живе в `percentile/test-groups.ts` і включає групи рушія. Групи рушія: `magick`, `resistMagic`, `corruption`, нова `fear`, нові `resistPoison` і `resistDisease` (TG-1). Заявлені ситуації: `begging, identifyCoins, runJump, ownCause, lieAboutCause, hearing, smell, taste, touch, inCombat, river, longJourney, acrobatics, wilderness, resistInfluence, crowd, nobles, atSea, talkOutOfTrouble, spoiledFood, arguingCase, cheating, delicateWork, attracted, falling, escapeBonds, appeaseSuperior, repair, cold`. На аркуші можна заявити все, крім `magick` і `corruption`, — їх ставить лише рушій (`SHEET_SITUATIONS`).
- **Рушій (виправлення бага).** `WfrpTestRef.situations?: readonly string[]`. У `wfrpTestBonus` ефект із `when` зараховується, лише якщо `when ∈ ref.groups ∪ ref.situations`. Ефект без `when` поводиться як раніше. `downtimeModsOf` пропускає ефекти з `when`, якщо ендевор не заявив цю ситуацію. Earn через Charm без професії заявляє `begging` (Panhandle, Income Endeavour).
- **Нові групи в рушії.** Тести страху й жаху (`psychology.ts`) передають у `selfTest` `ref = FEAR_REF` (`{...COOL_REF, groups:['fear']}`). `fearTestBase` (War Leader) не змінюється. Leadership-тест переносу Momentum (`momentum-mutation.ts`) передає `groups:['inCombat']`.
- **Сервер аркуша.** `parseWfrpSheetExtra` приймає `situations: string[]` (≤ 10, кожен ∈ `SHEET_SITUATIONS`). `rollWfrpSheetTest` кладе їх у `ref.situations`. Результат і `logData` отримують `situations`, щоб DM бачив, що заявлено.
- **Аркуш (UI).** `SheetWfrpBlock.situational?: { test: string; when: string; source: string }[]` — пасивні `wfrpTestMod` з `when` (`source` — назва здібності). Хук `useSheetSituations({ request, extra, setExtra })` фільтрує записи за тестом запиту через чистий `testKeyMatches` і повертає `null`, якщо нічого немає. Компонент `systems/wfrp/ui/sheet-roll/SituationPicker.tsx` (§5).
- **Валідатор.** `when ∈ WFRP_SITUATIONS`. i18n: `gameTerms.wfrpSituations.<key>` в обох локалях. Рядок редактора — `select` `when`, `describe` дописує «(коли …)».
- **Рядки:** 18 `SK_SITUATIONAL`, 10 `SK`, dutiful-aide, jack-of-repairs (P), feline-landing, supple-frame, hardened-against-cold (P до ONCE-1), seasoned-reveller (Endurance проти отрути).

### 4.2 UNITS-1 — `wfrpTestMod.unitsSl`

- **Форма.** `unitsSl?: true`. `refine` «не порожній» приймає й ефект лише з `unitsSl`.
- **Читач.** `WfrpTestBonus.unitsSl: boolean` (OR за ефектами, що пройшли фільтр). Спільний хелпер `unitsSlOf(sl, roll, passed)` у `percentile/` використовують і `downtime/roll.ts`, і `rollWfrpSheetTest`. Результат аркуша отримує `unitsUsed?: true`, а UI показує «одиниці кубика». У `downtimeModsOf` — `out.unitsSl ||= effect.unitsSl`. Бою не треба: усі цільові навички небойові.
- **Рядки:** seasoned-tradesman ×3 (`wfrpDowntimeMod` → `wfrpTestMod trade:X unitsSl`), plot-weaver, face-changer, memory-palace; разом із SIT-1 — barge-hand, sea-dog, spring-legs, striking-looks.

### 4.3 COND-1 = CG-1 — охорона від стану

- **Форма** (`ability-effects-talent.ts`): `wfrpConditionGuard { condition: WfrpConditionKey; reduce?: 1..2; per?: 'encounter' | 'always'; test?: { skill: string; difficulty?: DifficultyKey } }`. Треба задати `reduce` або `test`.
- **Читач** (`conditions/guard.ts`, виклик з `applyWfrpConditionTo` до обчислення `levels`). `reduce`: `levels -= reduce`. Для `encounter` діє лише перше накладання за бій (`wfrpState.guardUsed[condition]`, скидається з новим боєм). Якщо лишилось 0 рівнів — стан не ставиться і Momentum **не** втрачається. `test`: якщо є `input.rng`, кидається `selfTest` з ref навички. Успіх — стан не ставиться, лог `battleWfrp.log.conditionAvoided`. Без `rng` тесту немає.
- **Resolute (TAL-1 `resolute`).** У тій самій точці, перед `loseMomentum`: з `rng` — Challenging Cool. Успіх — Momentum лишається, лог.
- **Рядки:** hard-head (stunned, 1, encounter), slow-to-bleed (bleeding, 1, always), stout-heart (broken, 1, encounter), stubborn-grit (fatigued, 1, encounter), spring-back (prone, test athletics challenging; плюс `when acrobatics`), danger-sense (surprised, test intuition challenging), grim-resolve.
- **Ризик.** Не всі виклики передають `rng`. Задача проходить 17 файлів викликів і додає `rng` там, де він є в контексті (атака, крит, закляття, DM-стан, тики). Тест покриває DM-стан і атаку.

### 4.4 B S-пакет

| id | Форма і де | Читач | Рядки |
|---|---|---|---|
| VAL-1 | `scripts/templates/systems/wfrp/feat-effects.ts`: таблиця `kind → schema` дозволених у талантах ефектів. Сюди переїжджають наявні `note`, `wfrpTalent`, `wfrpPassion`, `wfrpPsychology`, `wfrpTestMod`, `wfrpCastMod`, `wfrpSpellList`, `wfrpDowntimeMod`, `flag sense`, `modifyStat FEAT_STATS` і додаються `wfrpReroll` та нові види 11c | `validateFeatAbilities` кличе таблицю | vital-strike (`wfrpReroll critInflicted keepBetter`) |
| TAL-1 | `TALENT_KINDS` += `combatMaster, frenzy, flee, feint, furiousAssault, slayer, resolute, reversal, inFighter, flagellant` | `outnumberWeight` ×2 (`traits/size.ts`); ручний Frenzy — `canFrenzy` у `usePsychologyPanel` і той самий гейт у `frenzy-mutation` (талант `frenzy` **або** `wfrpPassion frenzy`, інакше `WFRP_ERRORS.FRENZY_NO_TALENT`); `flee-mutation` без Broken + `disengage` +Move; `feint` у `WfrpAttackMods` (видно лише коли Momentum у нападника й не в цілі) + захист цілі за Intuition; `secondAttackBlocker` для `furiousAssault` без двох рук, з `meleeHit`, раз за раунд; `slayer`: нападник `moveMode charge` і більший → `withMomentum(target)`; `reversal`: у melee-резолві не `loseMomentum`, якщо тест носія успішний; `inFighter`: `longer = 0` у `canonDefence` (функція отримує `attacker`); `flagellant`: гілка Painless + Frenzy без тесту на Wound, якщо носій має Frenzy | battle-press, blood-fury, bolt-for-it†, false-attack, flurry-strike, giant-s-bane, grim-resolve (§4.3), turn-the-tables, penance-bearer, short-blade-trick (→ P) |
| ATK-1 | `wfrpAttackModFloor { attack: 'melee'\|'ranged'; keys: AttackModKey[]; floor: -2..0; when?: 'advantage'\|'aimed' }`, `ATTACK_MOD_KEYS` — закритий enum наявних ключів | постпрохід у `collectAttackMods`: мінусовий мод із ключем піднімається до `floor`. `aimed` = `wfrpState.aim` на ціль. `advantage` — після підсумку режимів | crack-marksman, long-shot, measured-blow, pinpoint-shot, tight-quarters-fighter† |
| ATK-2 | `wfrpWeaponFlaw { flaw: 'dangerous'\|'reload'; ignore?: true; by?: -1; groups?: string[] }` | dangerous — `setup.ts:223`; reload — `extract-attacks.ts:174` (перевірити, що ефекти власника доступні; інакше системний гачок у `ammo/spend`) | powder-hand, swift-reload |
| DMG-1 | `wfrpDamageBonus { attack; value: 1..4; when?: 'advantage'\|'charge'; ignoreFlaws?: ('partial'\|'weakpoints')[] }` | `combat/damage-bonus.ts`: крок `extra` у базовій шкоді й `ignoredAp`. Режим атаки прокидається в `MitigateCtx` | heavy-hitter (1 + 2 when advantage), reckless-rush, telling-shot |
| IMM-1 | `wfrpFearless { group: string }` (як `wfrpPassion.group`, `=Beasts`) | `traits/fearless.ts` `fearlessOf(tester, source)`. `pickThreat` відкидає загрозу **і для fear, і для terror** (рішення власника, канон — §8.1) | unafraid ×6 |
| HEAL-1 | `wfrpDowntimeMod.healWounds?: 1..4` | +N у `rollDailyRecovery` при успіху і в Heal-ендеворі для пацієнта-носія | fast-mender |
| CMD-1 | `Characteristics.talentStats?: { charMods?: Partial<Record<CharacteristicKey, number>>; fortune?: number }` — WFRP-кеш з пасивних `modifyStat wfrpX flat` (і в 11c-2 `wfrpFortuneMax`). Пише чиста `withTalentStats(c, featsById)` | `woundsMax`/`woundsBreakdown` беруть T + `charMods.t`. Бій як і раніше рахує `modifyStat` через `withCharMods`, тож подвійного рахунку немає. Писачі: `advance-handler` (купівля й undo — перерахунок з `talents`), створення (`create-wfrp-draft`) і решта місць, де пишеться `characteristics.talents` (знайти grep-ом у задачі). `CharacteristicsSchema` + дзеркало `readCharacteristics`. Адитивний бекфіл `scripts/templates/systems/wfrp/backfill-talent-stats.ts` (`--dry-run`) | hale-constitution |

i18n: `wfrpRegistry` (опції `wfrpTalent`, нові рядки), `battleWfrp.log.*`, `wfrpErrors`.

### 4.5 C S-пакет

| id | Форма | Читач | Рядки |
|---|---|---|---|
| CAST-1 | `TALENT_KINDS` += `instinctiveDiction, aethyricAttunement, holyHatred`; `talentCount(p, kind)` у `traits/talents.ts` (ранг = кількість збігів) | `miscast.ts`: minor з `instinctiveDiction` → `offset −20`, результат < 1 → miscast немає (Major без змін). `aethyricAttunement` ≥ 1 → minor двічі, береться кращий; ≥ 2 → те саме для major. `wfrpSpellPower`: `PRAYER_KINDS`-кінд miracle + `holyHatred` → +2 Wounds | clean-incantation, steadied-weave (опис + 2-й ранг), wrathful-prayer |
| CORR-1 | `TALENT_KINDS` += `pureSoul` | `corruptionThreshold(c, effects?)` ×2. Ефекти передають `corruption-handler` (`sheetEffectsOf`), `plan-grant` (вхід) і `sheet-block` (`participant`) | untainted-soul |
| DT-1 | `wfrpDowntimeMod.coinsMult?: 2` (лише `earn`); `params.criminal?: true` в earn-ендеворі + перемикач у UI ендевору | `endeavours.ts`: успіх + `criminal` → монети × mult | lawless-earner |
| TG-1 | групи `resistPoison`, `resistDisease` | `conditions/end-test.ts` читає `wfrpTestBonus` з ref, де `groups` = групи стану (poisoned → `resistPoison`). Заразом кінець стану отримує й решту модів носія — це канон. `downtime/ailments.ts`: festering-тест читає моди героя з `groups:['resistDisease']` (ефекти — як у `downtimeModsOf`). Хвороби в застосунку минають без тесту, тож festering — єдиний тест проти хвороби | hardened-against-poison/plague (`endurance advantage when resistPoison/resistDisease`) → P до ONCE-1 |

### 4.6 ADV-1 + EXCL-1 — модифікатори розвитку від талантів

- **Форма** (`ability-effects-talent.ts`): `wfrpAdvanceMod { skill: SKILL_ADVANCE_KEY | 'trade' | 'art'; inCareer?: true; flatCost?: 10..500 }`. `TALENT_KINDS` += `magicResistance`. `wfrpTestMod.exceptSpec?: string[]` (Linguistics: `language`, крім `magick`).
- **Читач.** Чиста `purchaseModsOf(talents, featsById) → { advance: AdvanceMod[]; magicResistance: boolean; spellTalent: boolean }` у `rules/advancement/talent-mods.ts`. `planPurchase` отримує `mods`. Збіг `inCareer` вважається кар'єрним: без ×`outOfCareerMultiplier` і без блоку `careerOnly`. `flatCost` — ціна підвищення навички. `magicResistance` відмовляє в Channelling і в талантах із `wfrpSpellList`/`wfrpSpellPick`, а з такими талантами — у самому `magicResistance` (`PurchaseError` `EXCLUDED` → `WFRP_ERRORS.ADVANCE_EXCLUDED`). Сервер (`advance-handler`) вантажить `loadFeatsById` раз на транзакцію. Клієнт (`AdvancementTab`/`AdvanceSections`) рахує ту саму ціну з `useFeats`.
- **Рядки:** artist ×4 (і баг: `sl:1` → `advantage`), gifted-craftsman ×6, tongue-for-tongues (`language adv exceptSpec ['magick']` + `flatCost 50`; maxRank → 1, опис), spell-ward.

## 5. UI вибору ситуацій у діалозі кидка (DS)

- Місце — `RollDialogBody` під полем складності, перед `FortunePicker`. Компонент `SituationPicker` (≤ 7 пропсів; бере обʼєкт із хука). Показується лише до кидка і лише коли хук повернув записи.
- Заголовок — `.hud-label` «Обставини». Рядки — `Checkbox` (`components/ui/checkbox`, `rounded-sm`) + `Label`: «<назва здібності> — <ситуація>» (`text-sm`, джерело — `text-hud-muted`). Без власних рамок: рядки в наявному `space-y-1`, клікабельний рядок має hover через кіт.
- Обране — `extra.situations` (масив, без дублікатів). Після кидка `RollResultView` показує «Обставини: …» (`text-xs text-hud-muted`) і «одиниці кубика», коли `unitsUsed`.
- Жодних кольорів поза токенами. Золото — лише для активного стану чекбокса (кітовий). Червоного немає. Тексти — `rest.sheetRoll.situations.*` в обох локалях.
- У 11c-2 (ONCE-1) поруч з'являється `SessionPowerPicker` з тим самим стилем: один `Checkbox` на кожну доступну силу, використані — `DISABLED_CLASS` з поясненням «використано цієї сесії».

## 6. Можливості 11c-2

| id | Форма і де | Читач / валідатор | Рядки |
|---|---|---|---|
| SPELL-1 | `wfrpSpellPick { spellLists: string[]; count: 1..5; xp?: 'arcane'\|'petty'\|'witch' }` | чиста `spellPicksOf(talents, featsById) → { source, lists, count, xp }[]`. `KnownSpellsEditor` групує вибране за талантом («Minor Gift 2/3») і пропонує лише заклинання з `lists`. Коли ліміт вичерпано, селект ховається. PATCH персонажа: гравець не виходить за пул і ліміт, DM — може. Старі ручні `knownSpells` рахуються «поза пулом». Бойовий лоадер не змінюється, бо `knownSpells` уже йде в бій | minor-gift (Cantrips ×3), wild-spark (`School of *` + `Thornwitchery` ×1) |
| SPELL-2 | `PurchaseRequest.kind` += `'spell'` (`key` = id заклинання), таблиці цін: arcane p115 (100/200/300/400/500 за кількість відомих), petty p123 (50, 100, 150…), witch p128 (200 + 100 за кожне) | `planPurchase` перевіряє, що заклинання є в списках `wfrpSpellPick` героя; ledger-запис `kind:'spell'` + undo. Кнопка «Вивчити за XP» у `KnownSpellsEditor` | minor-gift → F, lore-casting ×8 (`wfrpSpellList` → `wfrpSpellPick {count:1, xp:'arcane'}`, опис) |
| SPELL-2, бекфіл | `scripts/templates/systems/wfrp/backfill-lore-picks.ts` (`--dry-run`, лише додає) | героям Grim-кампаній із Lore Casting, чий рядок таланту переходить на `wfrpSpellPick`, у `knownSpells` дописується весь список, який лоадер давав раніше. Нічого не відбирає (рішення власника §5.6). На прод — лише після «так» власника | — |
| ONCE-1 | `wfrpSessionPower { power: 'ignoreNegatives'\|'autoPass'; test?: string; when?: WfrpSituation }`; стан `resources.sessionUsed?: string[]` (id здібності) | `onSession` очищує. Аркуш: `extra.power = <abilityId>` → сервер перевіряє, що сила не використана і пасує до тесту. Застосування: `ignoreNegatives` обнуляє мінусові SL/кроки/disadvantage, `autoPass` дає авто-успіх. Сила позначається використаною в тому ж `resourcesAfter`. Ручний тест кінця стану в бою (`condition-test-mutation`) приймає `power` і пише `sessionUsed` через `persistAlways` | focused-mind, hardened-against-cold/plague/poison (P→F) |
| RES-1 | `wfrpFortuneMax { add: 1 }` (повтор за ранг) → `talentStats.fortune` (CMD-1) | `fortuneMax(c) = (c.fortune ?? c.fate) + (c.talentStats?.fortune ?? 0)`. Пул, сесія й аркуш читають через `fortuneMax`, тож змін у читачах немає | fortune-s-favour |
| DARK-1 | — | нове джерело `combat/attack-mods/light.ts`: клітинка цілі темна за `lightAt` (лише на мапах зі світлом) → `{ key:'darkness', disadvantage: 1 }`, хіба що нападник має `hasSenseOf(darkvision)` у межах дальності. Мапи без світла — без змін | deep-sight, twilight-eyes |
| DR-1 | `TALENT_KINDS` += `drilled` | (а) `disengage-mutation`: якщо кожного ворога актора покриває суміжний союзник із `drilled`, Engaged з ним, — вільний Disengage без тесту. (б) `momentum-mutation` режим `drilled { allyIds }`: втратити Momentum → суміжні союзники з `drilled` отримують Momentum. (в) `WfrpTalentSchema` у `MISC_GRANT_SCHEMAS`; steadfast-ranks: `note` → `wfrpTalent drilled`. Кнопка в панелі Momentum | formation-drill; spell steadfast-ranks P→F |
| CAST-2 | `TALENT_KINDS` += `warWizard` | каст CN ≤ 5 як вільна дія за `loseMomentum`, коли Action уже витрачено. Далі `wfrpState.noMagicThisTurn` блокує cast і channel. Прецедент — `dualWielderFree`. Перевірка в WFRP-гачку касту + кнопка в UI касту | battle-weaver |
| OPT-2 | `TALENT_KINDS` += `beatBlade`, `disarm` | `resolve-attack/steps/trade-damage.ts`: після влучання в melee — `ctx.crit.negate({ holder: attacker, cost: 'battleWfrp.ui.trade.<talent>' })`, лише проти цілі не більшого Size; Disarm — лише з margin ≥ 4. «Так» → шкода 0 і маркер `beaten` (до кінця наступного ходу нападника: захист лише Dodge, атаки по цілі з Advantage; `MARKER_KEYS`, `defence.ts`) або `disarmed`. Пропозиція з'являється, лише коли в `AttackModsPicker` увімкнено «пропонувати обмін» | blade-bind, weapon-wrest |
| OPT-4 | дія-тест за шаблоном `intimidate-mutation`: `wfrpTalentAction { skill(s), vs, rangeYd, onWin: marker }` | Distract (Move-бюджет, маркер `distracted`: без Momentum і без Advantage до кінця твого наступного ходу — гачок у `withMomentum` і в режимах тесту); In-fighter — стан пари `inFighting` (зброя довша за Short = Improvised; вихід за Momentum на старті ходу) | diversion, short-blade-trick (P→F) |
| OPT-3 | `TALENT_KINDS` += `riposte, reactionStrike, fastShot, relentless` | Riposte: гілка «захисник виграв» у melee-резолві → шкода нападнику найкращою парирувальною зброєю (крок у `steps/`). Reaction Strike: атака `moveMode charge` → авто-тест Initiative цілі → вкладена атака до атаки нападника, раз за раунд. Fast Shot: дія на початку раунду до першого ходу (не Engaged, Pistol заряджений) + блок атаки на своєму ході. Relentless: після ходу ворога, що зробив Disengage від носія, — вікно реакцій (тест Athletics) → додатковий Move | counterstrike, charge-stopper, quick-draw, dogged-pursuit† |
| TER-1 | ядро: `BattleMapConfig.biome?: MapBiome` (`MAP_BIOMES = coastal, desert, rocky, tundra, wetland, woodland` у `lib/constants/`), вибір у редакторі карти; прапорець `ignoreDifficultTerrain.terrain?: MapBiome` | `ignoresDifficultTerrain(mover, map)` у `grid/edges.ts`/`path.ts`: прапорець із `terrain` діє, лише коли `map.biome === terrain`. Без `terrain` — як зараз (d20). VAL-1 пускає `flag ignoreDifficultTerrain` у таланти | terrain-strider ×6† |

## 7. Дані й вердикти за рядками

### 7.1 11c-1 (FULL 112, P 8, NARR +5, N 20)

**Група A (52 FULL):**
- `when` до наявного ефекту: alms-charm `begging`, coin-lore `identifyCoins`, fast-runner `runJump`, fervent-cause ×3 (`charm adv when ownCause` + новий `charm disadvantage when lieAboutCause`), keen-ears `hearing`, keen-sense-smell/taste/touch `smell`/`taste`/`touch`, rallying-voice `inCombat`, river-reader `river`, road-worn `longJourney`, steel-nerves `fear`, trail-sense `wilderness`, unbowed-will (`cool when resistInfluence` + `{test:'resistMagic', advantage}`), underfoot `crowd`, spring-back (`performance:acrobatics when acrobatics` + `wfrpConditionGuard prone athletics challenging`).
- Нові ефекти SK: barge-hand (`row`/`sail unitsSl when river`), court-manners (`charm`/`gossip adv when nobles`), danger-sense (`guard surprised intuition challenging`), deck-steady (`* adv when atSea`), fast-talker (`charm adv when talkOutOfTrouble`), iron-stomach (`endurance adv when spoiledFood`), plot-weaver (`gossip unitsSl` + `lore:politics unitsSl`), sea-dog (`row`/`sail unitsSl when atSea`), spellbinding-speaker (`lore adv when arguingCase`), spring-legs (`athletics unitsSl when runJump`), steady-hands (`heal`/`trade adv when delicateWork`), striking-looks (`charm unitsSl when attracted`).
- D (лише вердикт; ключ `NARR` → `SK`): accent-mimic, alley-prowler, easy-talker, inner-compass, looming-menace, palm-greaser, quick-reckoner, snare-wise, true-ear, tunnel-stalker, wall-climber, whip-hand, wildwalker; haggler-s-instinct, lamp-lit-studies, silver-tongue, helm-craft і trouble-sniffer (опис під канон, §5.7); seasoned-reveller (`drink adv` + `endurance adv when resistPoison`).
- seasoned-tradesman-brewer/carpenter/smith: `trade:X unitsSl` замість `wfrpDowntimeMod`.
- P: stacked-deck (`gamble`/`sleight-of-hand adv when cheating`). NARR: lip-reader, tail-master. N: page-turner (ключ `EXT`).

**Група B (38 FULL):** battle-press, blood-fury, bolt-for-it, false-attack, flurry-strike, giant-s-bane, grim-resolve, turn-the-tables, penance-bearer (TAL-1); vital-strike (VAL-1); field-commander (`wfrpTalent warLeader`, D); crack-marksman, long-shot, measured-blow, pinpoint-shot, tight-quarters-fighter (ATK-1); powder-hand, swift-reload (ATK-2); heavy-hitter, reckless-rush, telling-shot (DMG-1); hard-head, slow-to-bleed, stout-heart, stubborn-grit (CG-1); unafraid ×6 (IMM-1); fast-mender (HEAL-1); hale-constitution (CMD-1); field-bandager (`heal adv`, D), born-swimmer (`swim adv`, D), quick-feet (вердикт, D); feline-landing (`athletics adv when falling`), supple-frame (`athletics adv when escapeBonds`). P: short-blade-trick (`inFighter`). NARR: quibbler.

**Група C (22 FULL):** dutiful-aide (`charm adv when appeaseSuperior`, опис), face-changer (`entertain:acting unitsSl`), memory-palace (`lore unitsSl`), lawless-earner (DT-1), saddle-hardened (`ride adv`, опис), tongue-for-tongues (ADV-1), artist ×4 і gifted-craftsman ×6 (ADV-1), clean-incantation, steadied-weave, wrathful-prayer (CAST-1), untainted-soul (CORR-1), spell-ward (EXCL-1), simmering-fury (опис під канон: успішний WP-тест). P: jack-of-repairs (`trade adv when repair`), hardened-against-cold (`endurance adv when cold`), hardened-against-plague/poison (TG-1). NARR: always-ready, roadside-brewer. N до 11c-2: minor-gift, wild-spark (нечесні NARR → знаменник), focused-mind, battle-weaver, fortune-s-favour. **Прибрати** patron-s-boon-forge-fathers: рядок у `feats.json`, `icons.json`, записи `feats/…` в `i18n/uk.json`, запис у `verdicts.json`. Список `Rites of the Forge-Fathers` не існує.

**Ключі** (група A §3, B §3, C §3): `NARR` → `SK` (13), lip-reader/tail-master → `NARR`, page-turner → `EXT`, field-commander → без ключа, vital-strike → `CRIT`, penance-bearer → `CRIT_PENALTY`, born-swimmer/field-bandager → `TM`, feline-landing/supple-frame → `SIT`, always-ready/roadside-brewer → `NARR`.

### 7.2 11c-2 (FULL +25)

N→F (19): blade-bind, weapon-wrest, diversion, counterstrike, charge-stopper, quick-draw, dogged-pursuit, formation-drill, terrain-strider ×6, minor-gift, wild-spark, focused-mind, battle-weaver, fortune-s-favour. P→F (6): short-blade-trick, hardened ×3, deep-sight, twilight-eyes. Лишаються: stacked-deck P, jack-of-repairs P, page-turner N. Lore Casting ×8 лишаються FULL, але тепер чесно (1 + XP).

## 8. Корекції відносно README і груп

1. **Канон Fearless.** p119: «immune to fear from enemies in the chosen group» — без застереження. Hatred (p184) прямо пише «Fear (but not Terror)». Terror (p184) після тесту «causes Fear». Отже рішення власника «і проти Terror» узгоджене з текстом таланту. IMM-1 відкидає обидва види загроз.
2. **Forge-Fathers прибирається в 11c-1** (README ставив у 11c-2). Це лише дані. Рядків 245, знаменник 217 (а не 218), ціль FULL ≥ 174.
3. **Цифри 11c-1:** 189/8/20 замість ≈188/6/24. hardened ×3 стають P уже в 11c-1 (SIT-1 + TG-1), short-blade-trick — теж P, а Forge-Fathers не рахується.
4. **`rng` у стані вже є** (`SystemConditionApply.rng?`, прецедент `apply-shock.ts`), тож ядро не змінюється. Без `rng` тест охорони не кидається.
5. **Група `fear`** передається аргументом `ref` у виклики `selfTest` у `psychology.ts`, а не через `COOL_REF` (той ref спільний).
6. **CMD-1** не може рахувати таланти в `progression.maxHp`, бо його кличуть і клієнтські компоненти (`DmCharacterCard`, `BasicEditTab`) без фітів. Тому — WFRP-кеш `talentStats` у `characteristics` + адитивний бекфіл. Той самий кеш у 11c-2 закриває RES-1 без зміни ядрового `ResourcePoolSpec.max`.
7. **Хвороби в даунтаймі не тестуються** (лише festering). TG-1 `resistDisease` діє на festering-тест.
8. **Lore Casting:** зараз лоадер видає список динамічно, а в `knownSpells` нічого не записано. Перехід на `wfrpSpellPick` без бекфілу забрав би заклинання. Звідси адитивний бекфіл (§6).
9. **Розмір:** нові схеми й рядки — в нових файлах (§3). Група B пропонувала дописувати їх в `ability-effects.ts` (434) і `ability-effect-rows.ts` (487).

## 9. Межі системи й ратчети

- Ядро не називає WFRP. Ядрові зміни лише в 11c-2: `BattleMapConfig.biome`, `MAP_BIOMES`, `ignoreDifficultTerrain.terrain`. Назви нейтральні, d20 поводиться як раніше.
- Ратчети `system-imports-exempt`, `system-literals-exempt`, `i18n-exempt`, `cyrillic-comments`, `file-size-exempt`, `ui-scale` лише зменшуються. Помилки — у `WFRP_ERRORS`.
- **Міграцій БД немає.** `talentStats` і `sessionUsed` — JSON-поля наявних колонок. Нові HTTP-маршрути не потрібні. Нові бойові мутації 11c-2 (Distract, Fast Shot, Drilled-перенос) йдуть через `runBattleMutation` + Zod + дельти.
- Користувацькі зміни (ситуації в кидку — 11c-1; вибір заклинань і сили сесії — 11c-2) → записи в `lib/onboarding/whats-new.ts` + `messages/*/whatsNew.json`.

## 10. Ризики

- **SIT-1 змінює кидки:** бонуси, що зараз діють завжди (steel-nerves, road-worn, fast-runner…), перестануть діяти без ситуації. Це виправлення бага. Регресійний тест: Cool-тест без `fear` → 0 Advantage, тест страху → +1.
- **TG-1:** кінець стану починає читати всі `endurance`-моди носія. Тест на Poisoned з/без моду.
- **CMD-1/RES-1:** застарілий `talentStats`, якщо якийсь писач `talents` не викликає `withTalentStats`. Тест-гвардія: усі експортовані плани, що змінюють `talents`, повертають синхронний кеш.
- **ADV-1:** ціна клієнта й сервера мусить збігатися — одна чиста функція і спільний тест.
- **OPT-3:** атака поза ходом ламає припущення `requireOwnTurnActor`. Fast Shot і Relentless можна відкласти (§1).
- **TER-1:** біом на рівні карти — наближення для мішаних карт.
- **SPELL-2 бекфіл:** запускається один раз, ідемпотентний, `--dry-run` за замовчуванням. На прод — після «так».

## 11. Питання власнику (рекомендація за замовчуванням)

1. Dark Weave ×2 (Dark Lore) за каноном p115 — теж Arcane: 1 заклинання + XP. **Рекомендація:** так, у SPELL-2 разом із Lore Casting. Rite Keeper ×3 (Invoke) — окреме рішення, поза 11c.
2. Fast Shot і Relentless (OPT-3) — робити останніми; якщо 11c-2 переповниться, відкласти (метрика 212/2/3).
3. Злиття: 11c-1 у локальний main після рев'ю, 11c-2 — новою гілкою (прецедент 11a/11b).

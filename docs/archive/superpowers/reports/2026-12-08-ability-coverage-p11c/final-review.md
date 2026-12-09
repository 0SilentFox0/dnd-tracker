# Фінальне рев'ю 11c-1 (feat/ability-coverage-p11c, main..1f3e5cc59)

Рев'юер: Opus, 2026-12-09. Код не змінювався. Канон звірено з `~/Work/wfrp-extract/out/wfrp5/pages/` (p114–p128).

## Critical

Немає.

## Important

**I1. Кеш `talentStats` застаріває, коли таланти пише ДМ або форма створення.**
`systems/wfrp/rules/characteristics/reconcile.ts:54`: у гілці ДМ береться `withoutLedgers(incoming)`, тобто `talentStats` приходить від клієнта. `AdvancementEditor` (`systems/wfrp/ui/AdvancementEditor.tsx:36`) міняє `talents` напряму і йде через PATCH. Генеричне створення (`lib/server/characters/core/system-fields.ts`, `initial`) кеш теж не рахує. Наслідок: ДМ додав hale-constitution — Wounds не ростуть; прибрав — бонус лишається. Твердження «кожен писач `talents` перераховує кеш» хибне: перераховують лише advance, undo і draft.
Виправлення: нейтральний серверний хук, наприклад `SystemServer.characteristics.beforeWrite?(c, { db, campaignId })`. Викликати його в `lib/server/characters/operations/patch/write.ts` і на шляху create; wfrp-реалізація = `withStoredTalentStats`. Мінімум: у `reconcile` ніколи не брати `talentStats` від клієнта (`stored.talentStats`, якщо `talents` не змінились, інакше прибрати й перерахувати). Тест: PATCH ДМ, що додає/прибирає +T-талант → кеш оновлено.

**I2. Linguistics (tongue-for-tongues): фіксована ціна 50 XP діє і на Language (Magick).**
`systems/wfrp/rules/advancement/talent-mods.ts:96-100`: `advanceModFor` збігається за префіксом групи (`language` ~ `language:magick`). Канон p121: «its effects do not apply to Language (Magick)», тобто ні Advantage, ні ціна. Advantage виключено через `exceptSpec`, ціну — ні. Рядок позначено FULL.
Виправлення: `exceptSpec?: string[]` у `wfrpAdvanceMod` (або в `AdvanceMod`), фільтр в `advanceModFor`, у даних `exceptSpec:['magick']`. Тест: `language:magick` коштує як звичайно.

**I3. Resolute (grim-resolve) мовчки не діє в граплі й при втечі: немає `rng`.**
`systems/wfrp/server/battle/grapple-mutation.ts:236` (Entangled), `systems/wfrp/rules/combat/resolve-attack/steps/melee-ledger.ts:69` (Entangled при grapple-атаці), `systems/wfrp/server/battle/flee-mutation.ts:57` (Broken). Без `rng` `resoluteKeepsMomentum` повертає `kept:false`, тож носій втрачає Momentum без тесту. Те саме з тест-охоронами (spring-back, danger-sense). Grapple — частий шлях. `rng` там доступний (`rngOf(ctx)`, `s.ctx.rng`).
Виправлення: передати `rng` в усіх трьох місцях. `suffocate.ts` (Unconscious) можна лишити. Тест: grapple з носієм Resolute, preset успіху Cool → Momentum лишився.

**I4. unbowed-will (Iron Will) позначено FULL, але `resistInfluence` рушій не ставить ніде.**
Канон p121: Advantage на Cool проти впливу через Fellowship або магію. `systems/wfrp/rules/magic/resist-test.ts:93` додає лише групу `resistMagic`. Цільовий Cool у `systems/wfrp/server/battle/intimidate-mutation.ts:123` взагалі не читає `wfrpTestBonus`. Отже в бою талант не спрацьовує ніколи; лишається тільки ручна позначка на аркуші. До гілки він помилково діяв на всі Cool, тепер в бою не діє зовсім.
Виправлення: (а) у `resist-test` додати `situations:['resistInfluence']`, коли тест опору — Cool; (б) в intimidate рахувати Cool цілі через `wfrpTestBonus(..., { ...COOL_REF, situations:['resistInfluence'] })` + `resolveModeSources`. Або понизити вердикт до PARTIAL.

**I5. Бюджети червоні, тому гілку не можна зливати.** Деталі й дешевші шляхи — у розділі «Бюджети». `scope-size` входить у звичайний `test:run`, тож повний прогін червоний. Ліміти не піднімати: є дешевий фікс.

## Minor

- **M1. heavy-hitter / measured-blow: «з Advantage» = `hasMomentum`, а не режим кидка.** `systems/wfrp/rules/combat/damage-bonus.ts:37`, `attack-mods/floors.ts:16`. Канон p127/p116: «attack made with Advantage», тобто режим тесту. У canon5e Momentum дає +1 Advantage, але Disadvantage (Afraid тощо) може його скасувати, а +2 все одно додасться. Брати підсумковий режим кидка атаки з `ctx.attackRoll`/setup. Сам підхід «найкращий бонус таланту, а не сума» правильний: канон дає +1 або +2, а не +3.
- **M2. spell-ward «and vice versa» лише наполовину.** `talent-mods.ts:121`: маг без spell-таланту, але з авансами Channelling, купує spell-ward вільно. Додати до `spellTalent` перевірку `skillAdvances` для `channelling*` (передати характеристики в `purchaseModsOf`).
- **M3. Клієнт не знає про `EXCLUDED`.** `AdvancementTab` показує кнопку купівлі, сервер відповідає 409. Викликати `purchaseExcluded` у тому ж місці, де рахується ціна, і вимикати кнопку.
- **M4. Логіка в компоненті.** `systems/wfrp/ui/AdvancementTab.tsx:67` рахує `purchaseModsOf`. Винести ціну, моди й виключення в хук (`useAdvancePricing`), а компонент лише рендерить. Схоже в `EndeavourParams.tsx` (збирання `params` у колбеках) і `D100RollBody.tsx` (`canFeint` у JSX): дрібниці, але це порушення `components.md`.
- **M5. Тести хендлера мокають нову поведінку.** `systems/wfrp/server/__tests__/advance-handler.test.ts` мокає `purchaseModsOf` і `withStoredTalentStats`. Що `EXCLUDED` перетворюється на 409, а кеш пишеться на advance/undo, на рівні хендлера не перевірено. Додати один тест зі справжніми функціями поверх фейкового `db.feat.findMany`.
- **M6. Flagellant примусово вводить у Frenzy.** `systems/wfrp/rules/combat/talent-flags.ts:52-75`: канон p119 каже «you *may* enter a Frenzy». Frenzy має недоліки, тож примус відхиляється від канону. Або опція (як `crit.negate`-питання), або записати як свідоме спрощення в doc.
- **M7. Гейт ручного Frenzy і старі кампанії.** До гілки `blood-fury` мав порожні `abilities`. Поки шаблон не перепубліковано в наявні Grim-кампанії, герої з цим талантом втратять кнопку Frenzy. Публікацію шаблонів (план «template publish») зробити разом із мерджем; зазначити в STATUS.
- **M8. Combat Master множить вагу розміру.** `systems/wfrp/rules/traits/size.ts:160`: Large ×2 = 4. Канон p116: «count as two people». Для Average це те саме. Для більших — трактування; варто однорядкового коментаря або `max(weight, 2)`.
- **M9. Дублікати у фікстурах golden.** `lib/utils/abilities/__tests__/describe-fixtures.ts:315-320`: три фікстури (`wfrpAttackModFloor`, `wfrpWeaponFlaw`, `wfrpDamageBonus`) двічі; у снапшоті теж. Прибрати друге входження й оновити снапшот.
- **M10. `fullEdition` у `conditions/apply.ts:127`** вгадує повний профіль через `'slModel' in`, а потім робить каст. Простіше завжди брати `editionOf(input.rules)` або типізувати `edition` у `SystemConditionApply` повністю.
- **M11. Подвійне заперечення в swift-reload.** `weapon-flaws.ts:49`: `sum - (e.by ?? 0)` з `by:-1`, далі `reload - by`. Результат правильний, але читається погано. Краще `const by = Σ e.by` і `reload + by`.
- **M12. Перемикач «кримінальний заробіток»** (`EndeavourParams.tsx:68`) видно всім героям. Показувати лише тим, у кого є `coinsMult`, або хоча б з підказкою.
- **M13. `tuneAttacks`** застосовано лише в `battleDataOf` (герої). Юніти з `wfrpWeaponFlaw reload` його не отримають. Зараз таких даних нема; варто однорядкового коментаря в типі.

## Перевірка Review Focus (1–5)

1. **SIT-1:** OK. `situationMatches` без `when` дає `true`, тож поведінка без `when` байт-у-байт та сама. Аркуш (`refOf` + `extra.situations`), бій (FEAR_REF, Leadership `inCombat`, resistMagic) і даунтайм (`downtimeModsOf`, `endeavourRef` begging) фільтрують однаково. Розрив — I4 (`resistInfluence`).
2. **COND-1:** OK. Без `rng` тест не кидається. `reduce` до 0 → `avoided` → ранній вихід без `loseMomentum`. `encounter` витрачається лише при реальному зменшенні. `guardUsed` лежить у `battleData` учасника, який будується наново на кожен бій, тож скидання не потрібне. Concern виконавця знято.
3. **TAL-1:** OK. Гейт `mayFrenzy` стоїть і в `usePsychologyPanel`, і в `frenzy-mutation` (409). `inFighter` чіпає лише `longer` у `canonDefence`. Feint перевіряється на сервері (`feintDefence` → `canFeint`). Див. M6, M7.
4. **CMD-1/RES-1:** у бою подвійного рахунку T нема: `withCharMods` скидає кеш, коли згортає дельти, а `woundsMax` читає кеш лише поза згортанням. Але «кожен писач» не виконано — I1.
5. **ADV-1:** ціна клієнта = ціна сервера (обидва через `careerPrice(..., mods)`). `magicResistance` в обидва боки — лише для spell-талантів (M2), клієнт не показує виключення (M3). Language (Magick) — I2.

## Concerns виконавців — висновки

- Тест уникнення без складності (завжди Challenging): відповідає канону для всіх трьох рядків (Jump Up p121, Sixth Sense p126, Resolute p124). Поле складності не потрібне, доки нема рядка з іншою складністю.
- Місця без `rng`: grapple і melee-ledger треба виправити (I3), flee бажано, suffocate можна лишити.
- heavy-hitter бере найкращий бонус: правильно за каноном. Окреме питання — що вважати «Advantage» (M1).
- Leadership читає модифікатори тестів: правильно (rallying-voice `inCombat`, режим Advantage тепер доходить до кидка).
- `guardUsed` не скидається: це не баг, стан живе в учаснику бою.
- `talentStats` + бекфіл: скрипт адитивний, з CAS і dry-run за замовчуванням; фільтр кампаній через `PRESETS[key].base` коректний. Застарівання при записі ДМ — I1. Бекфіл треба запустити на проді після деплою, а після фіксу I1 — ще раз.
- `d12-columns` (`classIcon`): підтверджено, що падіння не пов'язане з гілкою, у діфі нічого не чіпає ці колонки. Лагодити окремо.

## Архітектура

- Ядро не називає систем: у `lib/` лише `ruleSystemOf(rules).combat.tuneAttacks?.(...)` і типи. Ратчети літералів і імпортів не росли.
- `RuleSystemCombat.tuneAttacks` + `types-attacks.ts`: нейтральні. Виправдано тим, що `attacksOf` не бачить розв'язаних здібностей. Альтернатива — читати Reload-талант у момент перезарядки всередині wfrp — дешевша для ядра, але розмазує логіку по кроках. Прийнятно; винесення типів ще й зменшило `types-combat.ts` (538 → 534).
- i18n: ключі en/uk збігаються в усіх 10 змінених неймспейсах. Проблема з розміщенням — у розділі «Бюджети».
- 500 рядків: нових порушень нема (великі лише тести, які ратчет не рахує).
- Зворотна сумісність JSON: усі нові поля опційні (`when`, `unitsSl`, `exceptSpec`, `healWounds`, `coinsMult`, `params.criminal`, `situations`, `talentStats`, `guardUsed`). Читачі толерантні (`readTalentStats`, слот `guardUsed`).

## Бюджети

**OpenAPI cap: 226_740 → 232_050 (+5.3 КБ; у ledger фінальне значення 232_050, а не 231_250).**
Заміряно: `buildOpenApi()` = 232 005 байт. WFRP-об'єкти ефектів займають 19.4 КБ, і кожен інлайниться двічі — у `Effect` і в `SpellEffect` (`wfrpAttackModFloor`, `"calledShot"` тощо трапляються по 2 рази).
Рекомендація: не виносити WFRP із документа. Це контент-API для імпорту й MCP, схеми фітів без ефектних видів там не обійдуться. Натомість:
(а) зареєструвати системні варіанти ефектів (або весь WFRP-юніон) як shared components і посилатися через `$ref`, як уже зроблено для `Ability` і `Trigger`. Економія близько 9.7 КБ, документ ~222 КБ, нижче старого ліміту; потім опустити cap;
(б) дешевший частковий крок — не пускати в `SpellEffect` суто талантові види (`wfrpAdvanceMod`, `wfrpFearless`, `wfrpConditionGuard`, `wfrpAttackModFloor`, `wfrpWeaponFlaw`, `wfrpDamageBonus`). Заодно це закриє дірку валідації: зараз API приймає ці види в заклинаннях.
Ріст +5.3 КБ сам по собі виправданий (6 нових видів ефектів), але піднімати cap, коли половина документа — дублікати, не варто. Зробити (а) в цій гілці або першою задачею 11c-2.

**`scope-size` (uk gzip): 13 бюджетів червоні (campaign base 18.97 проти 18.4 і похідні маршрути).**
Причина одна: `gameTerms.wfrpSituations` (35 міток) лежить у `CAMPAIGN_BASE`, тобто вантажиться на кожній сторінці кожної кампанії, зокрема D&D. При цьому ці самі 35 міток уже є в `wfrpRegistry.summary.effects.wfrpSituations` (WFRP-пак). Плюс `rest.sheetRoll.situations` і `rest.sheetRoll.unitsUsed` — WFRP-only рядки в ядровому `rest`.
Виправлення: видалити `gameTerms.wfrpSituations` з обох локалей. `SituationPicker` і `RollDialogBody` хай читають мітки з `wfrpRegistry` (`summary.effects.wfrpSituations`) або з одного WFRP-неймспейсу пакета `characterSheet`. `sheetRoll.situations/unitsUsed` перенести в WFRP-неймспейс. Очікувано база повернеться під 18.4 і всі 13 маршрутів позеленіють. Ліміти не піднімати. Якщо після переносу виросте пак `characterSheet` (10.02), це законний ріст пакета, його можна підняти на заміряне значення.

## Вердикт

**Не готово до мерджу, але близько.** Рушій здебільшого коректний і відповідає канону: умовні бонуси, охорони станів, пороги атак, шкода, прапорці, міскаст, ціни. Тести канону змістовні, а не на моках (окрім M5).
Перед мерджем: I1 (кеш при записі ДМ/create), I2 (Magick), I3 (`rng` у grapple/flee), I4 (`resistInfluence` або понизити вердикт), I5 (`scope-size` через дедуп міток; OpenAPI через `$ref`-дедуп). Після цього — повний `pnpm test:run` і ре-рев'ю діфа фіксів силами Sonnet. Minor — на розсуд, M7 (публікація шаблонів) — обов'язково в чеклист мерджу.

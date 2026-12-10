# Ч12 «дешеві виграші» — перерахунок рядків E (заклинання Grim)

Дата: 2026-12-10, гілка `feat/ability-coverage-p12` (main `fbe896c86`). Код не змінювався, тести не запускались. Канон: `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md`. Попередні перерахунки: `2026-12-05-p11a-grim-spells-recount.md`, `2026-12-05-p11b-grim-spells-recount/group-{A,B,C}.md`.

## Базова метрика

`pnpm content:coverage --template grim-d100` → spells 252 = **FULL 180 / PARTIAL 30 / NONE 8 / NARR 34**. Знаменник 218, FULL 82,6 %, F+P 96,3 %.

Вердикт рядка — ручний запис у `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (`grim-d100.spells.<slug>`). Для `structured`/`utility` рядків фінальний вердикт = ручний (`scripts/content/lib/classify.ts:69` `finalVerdict`). Тобто кожен рядок нижче переходить у FULL лише правкою `verdicts.json` після механіки/даних.

## Наявні примітиви, які перевикористовуються

| Примітив | Де | Для кого |
|---|---|---|
| `chooseOne` (вибір опції при касті, наявний діалог; Grim уже має wild-ally, acid-veins, conjured-edge) | схема `lib/utils/spells/model/schema.ts:365`; розгортання `lib/utils/battle/spell/cast/state.ts:199-240` (`expandChosen` у `cast/index.ts:38`); валідатор Grim `scripts/templates/systems/wfrp/spells.ts:248` (`choiceIssues`), `spells-grants.ts:259` (`choiceEffectOk`) | bone-binding, cold-verdict, temper-bands |
| `SystemOptionSchema`: системний ефект як опція `chooseOne` | `lib/utils/spells/model/schema.ts:361` | cold-verdict |
| `summon.count` формулою з `sl`, заморожується при касті (і в опції `chooseOne`) | `lib/utils/battle/spell/cast/effects.ts:41` `freezeSummonCount`, межі `lib/constants/spells.ts:88` | bone-binding |
| `casterCost` / `applyCasterCost` (кастер втрачає Σ max(0, roll−FB) через `loseWounds`) | `systems/wfrp/rules/magic/caster-cost.ts:36`; виклики `magic/cleanse.ts:204`, `magic/body-effects.ts:211` | draw-the-poison |
| Лікування хвороби чергою `wfrpPending` (`count/perSl`, спільний бюджет `itemsSpent`) | `systems/wfrp/rules/magic/body-effects.ts:180-225`, settle `magic/pending-ailments.ts:8`, `server/pending-handler.ts:69` | draw-the-poison |
| Атрибут Grim: стан з `rounds`, `lock`, `levels` формулою | `lib/utils/spells/model/attribute-schema.ts:46`; застосування `lib/utils/battle/spell/cast/cast-test.ts:37` `applyCastAttribute` (після `resolveEffects`) | scout/prowler-sight |
| `remoteSensor` (мап-ефект; ставиться для будь-якого касту в `cast-execute.ts:390`) | `lib/utils/spells/model/map-effects.ts:23`, `lib/utils/battle/spell/map-effects.ts:219` | scout/prowler-sight |
| Blinded з рівнями (−1 рівень наприкінці ходу, `lock` зупиняє) | `systems/wfrp/rules/conditions/blinded.ts:9`, `magic/condition-rules.ts:14` | scout/prowler-sight |
| Аури гранту `allAllies`/`allEnemies` (пасив гранту бачать усі) | `lib/utils/abilities/engine/core/collect-modifiers.ts:158` `appliesTo`, `:383` | hearth-cheer |
| Аура тест-моду з `rangeFt` (відстань від власника) | `systems/wfrp/rules/percentile/test-bonus.ts:135` | hearth-cheer |
| Блок психології ключами `conditionImmunity` | `systems/wfrp/rules/traits/passions/blocked.ts:7` `psychBlocked` (без перевірки відстані) | hearth-cheer |
| `teleportSelf` з формулою | `lib/utils/battle/spell/cast/resolve-effects.ts:290-330`, `teleport-feet.ts` | dark-door |
| `engagedFoes(p, ps, map, journal)` | `systems/wfrp/rules/combat/engagement.ts:74` | dark-door (якщо шлях через WFRP) |
| `wfrpWeaponQuality` у гранті (`damage`, `qualities`, `magical`) | `systems/wfrp/rules/ability-effects.ts` (`WfrpWeaponQualitySchema`), приклад conjured-edge | temper-bands |
| Frenzy: `isFrenzied`, `FRENZY_DAMAGE_BONUS = 1`, `frenzyTried` | `systems/wfrp/rules/traits/frenzy.ts:20,30`, `traits/passions/tick.ts:137`, `combat/mitigate.ts:298` | pack-frenzy |
| `wfrpArmourWear`, `wfrpSuffocate` | `systems/wfrp/rules/ability-effects.ts` | elemental-exhale (частково) |

**Варіант при касті з 11d.** Окремого механізму «варіант касту» (`CAST_VARIANT`) 11d не зробив — він лишився в M/L-хвостах SRD. Єдиний наявний вибір при касті — `chooseOne`; 11d лише розширив його опції (`GrantCastSchema`, `SystemOptionSchema`, ліміт 12). Grim може взяти `chooseOne` для рядків, де варіанти різняться **ефектами**. Варіанти, що різняться полями `casting.magic` (`damageBonus`, `attribute`, `ignore`), через `chooseOne` не виражаються (elemental-exhale).

**Важливо: аури з `sheetEffect` не доходять до інших.** `castUtility` (`lib/utils/battle/spell/cast/utility.ts:51`) кладе модифікатори `sheetEffect` таймером лише кастеру, а `collectModifiers` читає активні ефекти лише самого суб'єкта (`engine/effects/zone-effects.ts:11`). Тож у hearth-cheer зараз і Fel +1 SL, і блок Hatred/Animosity діють лише на кастера.

## Рядки

### cold-verdict — The Snow King's Judgement, p228

- **Канон:** Fel ярдів, 1 ціль. 1d10 Ран, ігнорує TB і AP, +1 за кожен SL. Якщо ГМ вирішить, що ціль не слабка, не боягузлива і не брехлива, ефект дістається кастеру.
- **Зараз:** P `COND`. Шкода повна (`ignore: tbAp`, `slBonus`, `dice 1`). Немає відкату на кастера.
- **Примітиви:** `chooseOne` + `SystemOptionSchema` (`schema.ts:361-365`); `loseWounds` через `applyCasterCost` (`caster-cost.ts:36`).
- **Зміна (S–M):** новий системний ефект WFRP `wfrpBackfire { damage: '1d10', plusSl: true }` (ігнорує TB/AP, іде через `loseWounds` → `applyDamageConsequences`), дозволений як опція `chooseOne`. Дані: `chooseOne [dealDamage spellRoll (звичайно), wfrpBackfire (ГМ визнав ціль гідною)]`. Валідатор `choiceEffectOk` має пустити `dealDamage spellRoll` і `wfrpBackfire`. Треба перевірити, що розгорнутий `dealDamage` з опції проходить шлях WFRP-шкоди (`magic/spell-damage.ts`), а для опції «відкат» ціль шкоди не отримує, хоча `dice: 1`.
- **Розмір:** S–M (новий ефект + журнал + i18n + валідатор + 2 тести).
- **Після:** F.
- **Ризик:** опцію обирає кастер, а не ГМ. Відкат за суттю — рішення ГМ. Прецедент death-knell (P `DM_RESOLUTION`) — це ж питання.
- **Питання власнику:** чи вважати FULL вибір «відкат» при касті (ГМ каже гравцю, що обрати)? Якщо ні — лишити P і перейменувати ключ на `DM_RESOLUTION` (XS).

### elemental-exhale — Breath, p243

- **Канон:** тест BS проти цілі в 20+WPB ярдах. Ціль і всі в IB ярдах протиставляють Dodge. Шкода WPB + варіант лору: Acid +4, по 1 шкоди кожній зброї й броні; Cold +2, Fatigued, «б'є останнім», противники +1 SL на захист; Electricity +2, ігнорує металеву броню, Stunned; Fire +5, Ablaze; Poison +2, Poisoned; Smoke — без шкоди, дим блокує огляд і дає Suffocation на WPB раундів.
- **Зараз:** P `COND` (ключ неточний). Немає жодного варіанта, лише шкода.
- **Примітиви:** `chooseOne` не підходить: варіанти міняють `damageBonus`/`attribute`/`ignore` у `casting.magic`. Є частини: `wfrpArmourWear` (Acid), `wfrpSuffocate` + зона (Smoke), атрибут Fatigued/Stunned/Ablaze/Poisoned. Немає ігнору металевої броні (E-AR не зроблено: `magic-schema.ts:35` має лише `ap|tbAp`; `metalAp` у `combat/participant.ts`) і немає «б'є останнім» (Cold).
- **Зміна:** E-VAR `magic.variants[] { id, damageBonus?, attribute?, ignore? }` з вибором при касті + E-AR `ignore: 'metalAp'` + Cold-ініціатива + Smoke-зона. Це M–L.
- **Розмір:** M–L. **Більший, ніж здається.**
- **Після:** P (навіть з E-VAR без Cold/Smoke лишиться P).
- **Рекомендація:** відкласти. Правка ключа на `CAST_VARIANT` (XS).

### temper-bands — Enchant Weapon, p253

- **Канон:** 1 ярд, одна немагічна зброя (своя чи союзника), WPB раундів: +WPB шкоди, Magical, Unbreakable. За кожні +3 SL — +1 якість або −1 вада на вибір.
- **Зараз:** P `OVERCAST` (ключ неточний). Грант `wfrpWeaponQuality {damage: wpb, add, unbreakable, magical}` лише на себе. Вибору за SL немає.
- **Примітиви:** `chooseOne` з `grantAbility` (conjured-edge — той самий патерн); `wfrpWeaponQuality.qualities`; заморожування `{cast}` з `sl` у грантах (`cast/grant-ability.ts:89`).
- **Зміна:**
  1. Дані (XS): `targeting {kind:'ally', range:5}`, грант `target:'targets'` (союзник у межах 1 ярда, включно із собою — перевірити, що `ally` допускає себе).
  2. Вибір (S–M): `chooseOne` з ≤12 опцій «база + якість X» / «база − вада Y», плюс ґейт за SL: опція з `minSl: 3` при SL<3 падає до бази. Найдешевше — поле `minSl?` на `QualityRef` у `wfrpWeaponQuality` (якість застосовується, лише якщо SL касту ≥ minSl, заморожується як `{cast}`). Ядро не чіпається.
- **Розмір:** S–M.
- **Після:** F, якщо власник погодиться на одну додаткову якість (SL 3–5). Друга й далі (SL ≥ 6) не покриваються. Повне E-PICK (мультивибір `floor(sl/3)`) — M із новим UI.
- **Ризик:** `appliesTo: 'all'` посилює всю зброю носія, а не одну. Зняття вади — перевірити, чи `wfrpWeaponQuality` вміє прибирати flaw (є лише `wfrpWeaponFlaw`, який її додає).
- **Питання власнику:** чи FULL при одній якості за SL ≥ 3? Чи потрібне зняття вад?

### scout-sight — Eagle's Eye, p224 / prowler-sight — Cat's Eyes, p224

- **Канон:** Fel ярдів, FB раундів. Спектральний орел (кіт): бачиш і керуєш ним. Власними очима (чуттями) не бачиш — вразливий.
- **Зараз:** P `SENSOR_SELF_BLIND`. `remoteSensor {rounds fb, at caster, move fel*3 by action}`, `executionMode: utility`. Сліпоти кастера немає.
- **Примітиви:** атрибут Grim `{condition:'blinded', rounds:{formula:'fb'}, lock:true}` (`attribute-schema.ts:46`, lock — `condition-rules.ts:14` зупиняє спад blinded з `conditions/blinded.ts:9`); `remoteSensor` ставиться для будь-якого касту (`cast-execute.ts:390`).
- **Чому не дані:** utility-каст обнуляє цілі й ефекти (`cast/utility.ts:26`), тож атрибут не ляже. А валідатор Grim пускає мап-ефекти лише в utility-рядках (`scripts/templates/systems/wfrp/spells.ts:727-738`; у native-рядку `remoteSensor` дасть issue з `effectIssues`).
- **Зміна (S):** валідатор пускає `BATTLE_MAP_KINDS` і в native-рядку. Дані: прибрати `executionMode: utility`, `targeting {kind:'self'}`, `casting.magic.attribute {condition:'blinded', levels:1, rounds:{formula:'fb'}, lock:true}`. Тест: native-каст ставить сенсор і кладе кастеру заблокований Blinded на FB раундів.
- **Альтернатива (S, ядро):** `remoteSensor.blindCaster?: true` у ядрі. Гірше: ядро вирішує, який стан накласти.
- **Розмір:** S (обидва рядки однією зміною).
- **Після:** F ×2.
- **Ризик:** рядки втрачають каст поза боєм з аркуша (для мап-сенсора це нічого не дає). Треба перевірити, що атрибут на `self` потрапляє в `affectedIds` (`cast-test.ts:33`).
- **Питання власнику:** —.

### dark-door — Shadowstep, p255

- **Канон:** WP ярдів, телепорт. Вороги, що Engaged з кастером у момент зникнення, отримують Surprised.
- **Зараз:** P `DT`. `teleportSelf {feet: {cast:'wp*3'}}` працює, Surprised немає. `surprised` заборонений у даних Grim (`FORBIDDEN_CONDITIONS`, `spells.ts:152`).
- **Примітиви:** блок телепорту `resolve-effects.ts:290-330` (позиція до стрибка відома лише тут); `isHostile` + `isAdjacentOnMap`; WFRP `engagedFoes` (`combat/engagement.ts:74`). Surprised у каталозі WFRP: `SKIP_ACTION`, 1 раунд (`conditions/catalog.ts:98`).
- **Чому не атрибут:** `applyCastAttribute` іде після `resolveEffects` (`complete-cast.ts:~84`), коли кастер уже стрибнув. Журнал Engaged (`isEngagedPair`) від позиції не залежить, але працює лише в `actionsModel: canon`.
- **Зміна (S–M):** ядро: `teleportSelf.departCondition?: string` — перед `teleportTo` ворожі сусіди кастера отримують цей стан через системне застосування станів. Ключ стану перевіряє валідатор системи; ядро системи не називає. Валідатор Grim: `surprised` дозволений лише в `departCondition`. `resolve-effects.ts` має 444 рядки (ліміт 500).
- **Розмір:** S–M.
- **Після:** F.
- **Ризик:** «Engaged» = сусідство, а не журнал canon. Для режиму canon це трохи ширше: сусід без обміну ударами теж стане Surprised.
- **Питання власнику:** чи прийнятне «сусідній ворог» замість журналу Engaged?

### cleansing-burn — Purge, p249

- **Канон:** WP ярдів, AoE WPB ярдів, WPB раундів. Горюче займається, істоти отримують +SL Ablaze. Підтримка в наступних раундах — дією + тест Channelling (+0). Кожні 30 хв Endurance (−1 SL), інакше Fatigued; провал закінчує закляття. Випалює порчу в предметах (час визначає ГМ).
- **Зараз:** P `SUSTAIN_CHANNEL`. Атрибут ablaze `levels 1, perSl 1`, зона WPB раундів з onEnter/onTurnStart ablaze (лише `side: enemies`).
- **Примітиви:** зона з формулою раундів; `magic.sustain` у системі (`zone-fire.ts:158`, `zone-triggers.ts:57`) — лише перевірка живого якоря, не продовження.
- **Зміна:** E-SUS `zone.sustain { test: 'channelling' }`: дія кастера з тестом продовжує зону на раунд, провал знімає. Нова дія UI + мутація. M.
- **Розмір:** M. **Більший, ніж здається.**
- **Після:** F (з E-SUS) або F з `note` за рішенням власника (XS).
- **Дрібниці даних (XS):** `side: enemies` → `all` (канон: «any creatures»). Перевірити, що `levels 1 + perSl 1` = канонічні «+SL Ablaze».
- **Питання власнику:** чи FULL з `note` («підтримка — повторний каст, ГМ веде Endurance»)? Інакше відкласти.

### bone-binding — Reanimate, p258

- **Канон:** WP ярдів, AoE WPB ярдів, до світанку. WPB+SL трупів як Zombies **або** Skeletons, починають Prone. Під контролем; падають, якщо кастер помер або Unconscious. За кожні +2 SL — ще WPB+SL.
- **Зараз:** P `SM`. `summon mire-skeleton, count {cast:'(wpb+sl)*(1+floor(sl/2))'}, startCondition prone, endsWithCaster`. Вибору зомбі/скелет немає (fix-wave 11b-2, I8).
- **Примітиви:** `chooseOne` з `summon`-опціями (wild-ally — той самий патерн); `freezeSummonCount` розморожує і в опціях (`cast/effects.ts:41,101`); юніт `barrow-shambler` (Restless Dead, undead, Fear 1) як зомбі.
- **Зміна (XS, лише дані):** `chooseOne [summon mire-skeleton …, summon barrow-shambler …]` з тими самими `count`/`startCondition`/`endsWithCaster`. Валідатор `choiceIssues` → `summonIssues` уже це покриває.
- **Розмір:** XS (+1 тест даних).
- **Після:** F.
- **Ризик:** клемп кількості 1..10 (`SUMMON_COUNT_BOUNDS`) — при WPB 4 і SL 4 канон дає 24, рушій дасть 10. Це вже так і зараз, і це не відрізняє рядок від grave-rising (FULL).
- **Питання власнику:** —.

### hearth-cheer — Goodwill, p255

- **Канон:** AoE FB ярдів навколо кастера, WPB хвилин. Усі тести Fel в зоні +1 SL. Animosity і Hatred не діють.
- **Зараз:** P `PSY_AURA`. `executionMode: utility`, `sheetEffect` WPB хвилин з модифікаторами: `wfrpTestMod fel +1` (`allAllies`/`allEnemies`, `rangeFt fb*3`) і `flag conditionImmunity [hatred, animosity]`. У бою це таймер **лише кастера** (`cast/utility.ts:51`, `zone-effects.ts:11`). Отже, і Fel-аура, і блок психології діють лише на кастера, а не лише блок, як записано в ключі.
- **Примітиви:** пасив гранту з `target: allAllies/allEnemies` бачать усі (`collect-modifiers.ts:158,383`); `wfrpTestMod.rangeFt` з відстанню (`test-bonus.ts:135`); `psychBlocked` (`traits/passions/blocked.ts:7`) читає прапорці через `findFlags` — аура гранту дійде, але без відстані.
- **Зміна:**
  1. (S, дані + валідатор) Перевести в native: `grantAbility` на себе, passive, `duration {rounds:{formula:'wpb*6'}}` (хвилини → раунди, як soothing-hush). Ефекти: дві аури `wfrpTestMod fel +1 rangeFt fb*3` і два `flag conditionImmunity [hatred, animosity]` з `target allAllies` / `allEnemies`. Перевірити, що валідатор грантів (`spells.ts:300+`) пускає `target` на flag.
  2. (S+, якщо потрібна межа FB ярдів для психології) `psychBlocked` перевіряє відстань власника прапорця. Для цього треба протягнути `map` у місця виклику (`passions/table.ts:20`, `passions/effects.ts:22,47`). Або окремий WFRP-ефект `wfrpPsychBlock { keys, rangeFt }` за зразком `wfrpTestMod`. Це ближче до M.
- **Розмір:** S (варіант 1) / M (варіант 2).
- **Після:** F (варіант 1 — за умови, що власник прийме блок на все поле бою).
- **Ризик:** native-рядок втрачає каст з аркуша поза боєм. Соціальне закляття переважно позабойове; поза боєм тести Fel веде ГМ.
- **Питання власнику:** (а) чи прийнятний блок Hatred/Animosity на все поле бою замість FB ярдів? (б) чи можна прибрати utility (каст з аркуша)?

### draw-the-poison — Bitter Catharsis, p226

- **Канон:** дотик, 1 ціль. Знімає одну отруту або хворобу, +1 за кожні +2 SL. За кожну зняту кастер отримує 1d10 − FB Ран.
- **Зараз:** P `DISEASE_COST`. `wfrpCleanse poisoned {levels 1, perSl 2, casterCost 1d10/item}` + `wfrpAilment disease cure {count 1, perSl 2}` зі спільним бюджетом (`itemsSpent`, `body-effects.ts:185`). Ціни за хворобу немає: її прибрали у фікс-хвилі 11b (06756733a). Лікування стає в чергу, а в бою невідомо, чи має ціль хворобу: `downtime` вирізається зі знімка учасника (`combat/participant.ts:95`). Тож ціна за чергу стягувалася б навіть без хвороби.
- **Примітиви:** `applyCasterCost` (`caster-cost.ts:36`) уже підключений у гілці ailment (`body-effects.ts:211`); `settlePendingAilments` (`pending-ailments.ts:8`).
- **Зміна (S):** у знімок учасника класти лічильник хвороб (`stats.diseases` = к-сть `downtime.ailments` типу `disease`, `participant.ts:95`). Лікування в `body-effects.ts` обмежувати `diseases − уже в черзі cure`. Повернути `casterCost` у рядок `wfrpAilment` даних. Тест: ціль із 2 хворобами при SL 4 → 2 записи cure (не 3), кастер платить за 2. Ціль без хвороб → 0 записів, 0 шкоди.
- **Розмір:** S. Зміна форми знімка — перевірити `snapshotHash` і читачі `PARTICIPANT_SLOT`.
- **Після:** F.
- **Альтернатива (XS, за рішенням):** повернути `casterCost` без лічильника — кастер платить за кожен запис у черзі навіть без хвороби. Рев'ю 11b це відхилило.
- **Питання власнику:** —, якщо S. Якщо XS — потрібне явне «так».

### pack-frenzy — Ulric's Fury, p228 (опційно)

- **Канон:** Fel ярдів, 1 союзник, FB раундів. Союзник може на своєму ході безкоштовно пройти тест Frenzy. Замість вільної атаки Frenzy дає +1d10 шкоди (вибухова на 10) до першого влучання в ближньому бою за хід.
- **Зараз:** P `RT` (ключ неправильний). Грант `wfrpPassion frenzy` = звичайний Frenzy (+1 шкоди, `FRENZY_DAMAGE_BONUS`, вільна атака через `state-parts.ts:138`).
- **Примітиви:** `frenzyTried`, `isFrenzied`, `mitigate.ts:298`, `assert-action.ts:21`.
- **Зміна:** E-FR `wfrpPassion { passion:'frenzy', fury:true }`: безкоштовний тест щоходу, без вільної атаки, перше влучання в ближньому бою за хід +1d10 з вибухом (лічильник на хід). M (бойовий рушій, 3–4 файли).
- **Розмір:** M.
- **Після:** F.
- **Рекомендація:** відкласти. Правка ключа `RT` → `FRENZY_FURY` (XS).

### huntmaster-trail — Lord of the Hunt, p227 (опційно)

- **Канон:** на себе, FB годин. Слід здобичі не губиться (лише надприродне його обриває; в поселенні слід закінчується). +1 SL до всіх тестів щодо здобичі.
- **Зараз:** P `MAP_UTILITY`. utility без ефектів.
- **Примітиви:** ядровий `mark` + `perMark` (hunters-mark), `wfrpTestMod`.
- **Зміна:** E-QM `wfrpTestMod.vsMark` (бонус лише в тестах проти носія мітки) + мітка при касті + `sheetEffect` FB годин. M. Даними (`sheetEffect` + `track +1`) рядок лишається P.
- **Розмір:** M.
- **Після:** F з E-QM, інакше P.
- **Рекомендація:** відкласти. Позабойовий рядок, у бою користь мала.

## Підсумок

| Рядок | Зараз | Розмір | Тип | Після | Рішення власника |
|---|---|---|---|---|---|
| bone-binding | P SM | XS | дані | F | — |
| scout-sight | P SENSOR_SELF_BLIND | S | валідатор + дані | F | — |
| prowler-sight | P SENSOR_SELF_BLIND | (та сама) | дані | F | — |
| draw-the-poison | P DISEASE_COST | S | WFRP: лічильник хвороб у знімку | F | — (або XS з «так») |
| hearth-cheer | P PSY_AURA | S | дані + валідатор (native-грант з аурами) | F | блок на все поле; без utility |
| temper-bands | P OVERCAST | S–M | дані + `QualityRef.minSl` | F | одна якість за SL ≥ 3 |
| dark-door | P DT | S–M | ядро `teleportSelf.departCondition` + валідатор | F | сусідство замість журналу |
| cold-verdict | P COND | S–M | WFRP `wfrpBackfire` в `chooseOne` | F | вибір «відкат» при касті |
| cleansing-burn | P SUSTAIN_CHANNEL | M (або XS note) | E-SUS | F | FULL з `note`? |
| elemental-exhale | P COND | M–L | E-VAR + E-AR + ініціатива + дим | P | відкласти |
| pack-frenzy | P RT | M | E-FR | F | відкласти |
| huntmaster-trail | P MAP_UTILITY | M | E-QM | F | відкласти |

**Прогноз.** XS+S (bone-binding, scout, prowler, draw-the-poison, hearth-cheer) дають +5 → FULL 185 (84,9 %). З S–M (temper-bands, dark-door, cold-verdict) — +8 → **188 / 22 / 8 / 34** (86,2 %). Якщо власник погодиться на cleansing-burn з `note`, то 189 (86,7 %). NONE не змінюється (8).

**Правки ключів без зміни вердикту (XS):** elemental-exhale `COND` → `CAST_VARIANT`; pack-frenzy `RT` → `FRENZY_FURY`; temper-bands `OVERCAST` → `SL_PICK` (якщо рядок відкладуть).

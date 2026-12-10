# Ability coverage P13 — хвости (spec)

Джерела: епік `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Хвости після P12»), звіти P12 `docs/archive/superpowers/reports/2026-12-10-ability-coverage-p12/{final-review,fix-wave-report}.md`, перерахунок P12 `docs/superpowers/research/2026-12-10-p12-recount/*.md` (там опис канону й примітивів по кожному рядку — імплементери читають відповідний розділ). Вердикти — `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (кожен FULL — запис там; поле `reason` — чесне застереження).

## Метрика (`pnpm content:coverage --template <key>`, 2026-12-10, c809f87f3)

| Набір | Зараз F/P/N/NARR | Ціль після P13 |
|---|---|---|
| SRD monsterActions (159) | 153/6/0/0 (96,2 %) | **158/1/0/0** (99,4 %; лишається ghost possession) |
| SRD spells (340) | 278/45/0/17 (86,1 %) | **281/42/0/17** (86,6 %) |
| SRD feats (21) | 20/0/1/0 | без змін |
| HOMM skills / spells | 120/0/0 · 55/0/0 | без змін |
| Grim spells (252) | 188/22/8/34 (86,2 %) | **192/18/8/34** (88,0 %); 191, якщо elemental-exhale лишиться P (рішення 7) |
| Grim talents (245) | 210/4/3/28 | без змін |

## A. SRD-заклинання

**A1 wall-of-ice — P `WALL_DESTROYED_ZONE` → F (S+).** Зараз `scripts/srd/overrides/spells.ts:2100` (лінія 100 фт + `createTerrain wall` 20 клітинок, `segment` AC 12/HP 30). Знищений сегмент видаляє клітинки (`withoutSegment`, `lib/utils/battle/grid/wall-segments.ts:54`), морозного повітря немає. Концентраційна зона вже реєструється з `triggers: {}`, `side:'enemies'`, без `dice` (`lib/utils/battle/spell/zone-hazard.ts:430-441`).
Рішення: `createTerrain.segment.remnant?: ZoneTrigger`. Якщо задано — зона стіни реєструється з `side:'all'`, `triggers.onEnter = upcastTrigger(remnant)`; `withoutSegment` лишає клітинки як `{kind:'hazard', label, zoneId, untilRound}` замість видалення. «Вперше за хід» уже дає наявний ключ `zoneHits` (одне спрацювання на раунд, `zone-fire.ts:167-176`). Дані: `remnant {save con, upcastDice 1, effects: [when fail → '5d6' cold, when success → {formula:'floor(5d6/2)'} cold]}` (той самий прийом, що в A4). Форма купола/кулі: див. рішення 1.
Повторно: `paintSegments`, `withZone`, `upcastTrigger`, `fireZoneTrigger`.

**A2 reverse-gravity — P `FALL_DAMAGE_BY_HEIGHT` → F (S).** Зараз `spells-utility.ts:1510`: `inputDice` (висота стелі ×10 фт), удар `{spellRoll:100}` вгору, грант `effectExpired` → фіксовані `'10d6'` вниз. `{spellRoll}` у гранті не заморожується (`grant-ability.ts:84-95` морозить лише `{cast}`; `amount.ts:76-82` без ролу дає 0).
Рішення: (1) `applyGrantAbilities` морозить `{spellRoll:P}` у гранті в рядок кубів касту (`${n}d${sides}`, P = 100) — перевірити grep'ом, що інших грантів зі `spellRoll` немає; (2) дані: `chooseOne [Стеля: dealDamage {spellRoll:100} fall, Відкрите небо: note]`, грант падіння вниз `{spellRoll:100}`. Ввід = висота падіння (стеля або 10 для відкритого неба), тож обидва випадки точні за RAW. Рішення 2.

**A3 animate-objects — P `ANIMATED_OBJECT_STATS` → F (S–M).** Зараз `spells-utility.ts:981` + `objectForm` (`:391`) — таблиця 2014 (Tiny AC 18 … Large AC 10), неканонічні `multiattack: 2` і `scaling.attacks`, Large фіксовано 2, Huge немає (`SUMMON_INLINE_SIZES` = tiny…large, `lib/utils/spells/model/schema.ts:229`; `GRID_SIZE`, `lib/utils/battle/summon/inline-summon.ts:18`).
Рішення: блок 5.2 Animated Object — AC 15; HP 10 (≤Medium) / 20 (Large) / 40 (Huge); speed 30; імунітет poison/psychic і станів charmed/exhaustion/frightened/paralyzed/poisoned; Slam: бонус = `scaling.attackBonus:'spellAttack'`, шкода force `1d4+3` / `2d6+3` + `spell_mod` / `2d12+3` + `spell_mod`; апкаст як середнє (`floor(2.5|3.5|6.5*(slotLevel-5))`, як інші inline-скейли). Три опції `chooseOne` (≤Medium, Large, Huge); `count: {ability:'spellcasting', per?: 1|2|3}` (floor, мінімум 1); `huge` у `SUMMON_INLINE_SIZES` + `GRID_SIZE huge: 3` + опція редактора + i18n. Прибрати `multiattack`/`scaling.attacks`. Рішення 3.

**A4 conjure-celestial — F з reason → F без reason (S).** Зараз `spells-riders.ts:174-186`: `upcastDice: 1` на тригері додає +1d12 до кожного рядка кубів, тож гілка успіху `'3d12'` отримує +1d12 замість +0,5d12; лікування `'4d12'` без модифікатора.
Рішення: `upcastTrigger` (`lib/utils/battle/spell/zone-upcast.ts`) навчити піднімати перший `NdM` і в `amount: {formula}`; дані: успіх `{formula:'floor(6d12/2)'}` → `floor((6+s)d12/2)` (точна половина), лікування `{formula:'4d12 + spell_mod'}`. Нова d20-змінна формул `spell_mod` = `abilityModOf(p,'spellcasting')` (`systems/d20/rules/ability-variables.ts`; `lib/utils/battle/participant/ability-mod.ts`). Перевірити, що `owner` у вогні зони — кастер. Зняти `reason`.

**A5 prismatic-spray — F з reason → F без reason (S, опційно).** Зараз violet: `blinded` 2 раунди + `saveEnds wis tally onFail banish` (`spells.ts:648`), рятівка — на кінці ходу цілі. RAW — на початку наступного ходу кастера.
Рішення: `saveEnds.when: 'sourceTurnStart'` — `waitsOutsideTurnEnd` (`systems/d20/rules/saves/save-ends.ts:307`) пропускає кінець ходу, `processTurnStart` (`lib/utils/battle/turn/enter-source-turn.ts`) кидає такі рятівки для ефектів, чиє джерело — поточний учасник (за зразком `tickSourceDots`). Промінь 8 («два промені») лишається рівномірним вибором 1–7 (погоджено в 11d) — reason про промінь 8 замість violet.

**A6 dream — уже зроблено.** F як utility (`spells-utility.ts:1838`): позабойовий каст на персонажа кладе `noRestBenefit` цілі (`lib/server/characters/core/utility-cast-handler.ts:78`, `lib/utils/characters/sheet-effects/rest-denial.ts`), рятівка — `askDm`. Бойової частини в заклинання немає (8 год трансу, ціль спить) — ділити нема чого. Без змін.

## B. Grim

**B1 elemental-exhale — P `CAST_VARIANT` → F з reason (M).** Зараз рядок у `data/templates/grim-d100/spells.json`: лише шкода WPB `missile`, варіантів лору немає. `chooseOne` не міняє поля `casting.magic` (`lib/utils/spells/model/magic-schema.ts`), `ignore` знає лише `ap|tbAp`, хоча `metalAp`/`nonMetalApAt` уже є (`systems/wfrp/rules/combat/participant.ts:162`).
Рішення: новий WFRP-ефект `wfrpCastVariant { bonus?, attribute?, ignore?: 'metalAp', noDamage?, extra? }` як опція `chooseOne` (шлях `SystemOptionSchema` і `expandChosen`, як `wfrpBackfire`); `spell-damage.ts` (`ignoredOf`, `:140`) читає обраний варіант: бонус до шкоди, `ignore:'metalAp'` → AP = `nonMetalApAt`, атрибут (стан) — через наявний `applyCastAttribute`. Шість опцій: Acid +4 + `wfrpArmourWear`; Cold +2 + Fatigued; Electricity +2 + metalAp + Stunned; Fire +5 + Ablaze; Poison +2 + Poisoned; Smoke — `noDamage` + `wfrpSuffocate` WPB раундів. Не моделюється: Cold «б'є останнім» і +1 SL захисникам, дим не блокує огляд → `reason`. Рішення 7.

**B2 pack-frenzy — P `FRENZY_FURY` → F (S–M).** Зараз грант `wfrpPassion frenzy` = звичайний Frenzy: +1 шкоди (`FRENZY_DAMAGE_BONUS`, `systems/wfrp/rules/combat/mitigate.ts:298`), вільна атака (`withAttacksLeft`, `systems/wfrp/rules/state-parts.ts:138`). Тест входу у Frenzy уже безкоштовний (`frenzy-mutation.ts` не витрачає дію).
Рішення: `wfrpPassion.fury?: true`: без вільної атаки; перше влучання в ближньому бою за хід — +1d10 з вибухом на 10 замість +1 (прапорець «уже влучив цього ходу» у WFRP-стані ходу, скидається на початку ходу). Лише `psychologyModel: 'extended'`, як і сам Frenzy.

**B3 huntmaster-trail — P `VS_MARK_BONUS` → F (S–M).** Зараз utility без ефектів. `wfrpTestMod` (`systems/wfrp/rules/ability-effects.ts:282`) не знає опонента; `WfrpTestRef` (`systems/wfrp/rules/percentile/test-bonus.ts:23`) без `opponentId`; ядровий `mark` + `countMarks` уже є (`collect-modifiers.ts:257`).
Рішення: `WfrpTestRef.opponentId?` (атака: ціль; парирування/ухил: атакувальник; опір закляттю: кастер) + `wfrpTestMod.vsMark?: string` — мод діє, лише коли опонент несе мітку власника. Дані: native, ціль — 1 ворог, `mark {markId:'quarry', FB год → раунди}` + грант собі `wfrpTestMod {test:'*', sl:1, vsMark:'quarry'}`. Слід, що не губиться, — поза боєм → `note`. Рядок втрачає каст з аркуша (рішення 9).

**B4 cleansing-burn — P `SUSTAIN_CHANNEL` → F (M).** Зараз зона WPB раундів, `side:'all'`. У WFRP `magic.sustain = noSustain` (`lib/utils/battle/spell/none.ts:7`), дії «підтримати» немає.
Рішення: ядро — `zone.sustainable?: true` (нейтральний прапорець «кастер може подовжити дією»), копіюється в `SpellZone`. WFRP — системна дія `sustainZone` (`systems/wfrp/server/battle/sustain-zone-mutation.ts`, за зразком `dispel-mutation.ts`): витрачає дію, тест Channelling +0 (`systems/wfrp/rules/magic/channel.ts`); успіх → `untilRound = max(untilRound, round + 1)` для зони й клітинок, провал → зона знімається. Кнопка — у WFRP-панелі дій (як Dispel). Endurance кожні 30 хв — поза боєм (`note`). Рішення 10.

## C. Монстри

**C1 kraken fling + C4 solar radiant-teleport — P → F (S, один примітив).** Fling (`scripts/srd/overrides/monster-actions-wounds.ts:12-40`): кидок `push toCell teleport landNear`, хто стоїть у клітинці призначення, рятівку не кидає. Solar: зараз шаблон-еманація від місця старту, без телепорту. `burst` (`lib/utils/battle/spell/cast/burst.ts`) має центр лише в `targetIds[0]`, включає сам центр і виконується до телепорту (`resolve-effects.ts:257` vs `:291`).
Рішення: `burst.centre?: 'target' | 'self' | 'aim'` + `excludeTargets?: true` (центр/цілі касту не зачіпає); бурсти з `centre` `self`/`aim` виконуються після push/teleport. Fling: `burst {centre:'aim', radiusFeet:0` (схема `min(5)` → `min(0)`; 0 = лише істоти, чий слід містить клітинку), trigger: save dex, fail 4d8 + prone, success половина}`. Solar: `targeting self`, `teleportSelf {feet:60}`, `burst {centre:'self', excludeTargets, radiusFeet:10, dice '2d10', save dex half}`.

**C2 djinni create-whirlwind — P `FORCED_MOVE_PULL_THROW` → F (S–M).** Зараз `monster-actions.ts:354`: зона з `move drift`, onEnter → restrained (saveEnds) + dot; «рухається разом із вихором» немає; «рятівка раз за хід» уже є (`zoneHits`).
Рішення: `zone.move.carry?: true` — при зсуві зони (`zone-move.ts`, `zone-schedule.ts:117`) учасники зі станом, накладеним цією зоною (джерело — ключ зони, перевірити поле в `fireTrigger`), зсуваються на той самий вектор до найближчої вільної клітинки (`nearestStandable`).

**C3 wight life-drain — P `ON_KILL_SUMMON` → F з reason (XS, лише вердикт).** Бойова частина повна (шкода + зменшення max HP, `monster-actions.ts:210`). Підйом зомбі через 24 год — поза боєм; ДМ додає зомбі сам. `reason`.

**C5 centaur trampling-charge — P `MOVE_PATH_AREA` → F з reason (S).** Зараз `targeting area range 5` — неправильна геометрія, кентавр не рухається.
Рішення: `targeting {template line, size 50, side enemy}` + `filter.sizes.max medium`, `moveSelf.to: 'aimEnd'` (нове значення; кентавр стає на вільну клітинку біля кінця лінії, без провокацій — як телепорт). `reason`: шлях прямий, не довільний.

**Ghost possession** — L, не робимо (лишається P `POSSESSION_BODY_SWAP`).

## D. Відкладені дрібниці рев'ю

| # | Зараз | Рішення | Розмір |
|---|---|---|---|
| D1 | `build-sheet.ts:236` показує `maxTargets` без `kindTargetsBonus(p,'ranged')` (`lib/utils/abilities/build/bake.ts:147`) | у листі `targets.rangedMax` (коли бонус > 0), UI: «макс. N (дальні: M)» | XS |
| D2 | `regurgitate.feet` не жорсткий (`battle.md:631,634`) | `settleReturns` спершу шукає клітинку в межах `feet`, інакше — як зараз; прибрати «спрощення» з battle.md | XS |
| D3 | редактор `spellFailure` за замовчуванням `somaticOnly: true` (`flag-rows-spell.ts:33`); з `verbalOnly` = «S і V» (`spell-failure.ts:38-41`) | defaults `{percent: 25}`; `somaticOnly`/`verbalOnly` взаємовиключні (refine у схемі + редактор знімає інший тумблер) | XS |
| D4 | `verbalCastBlocked` → загальна `BATTLE_CASTER_CANNOT_CAST` (`spell-mutation.ts:146-154`); книга не сірить V-заклинання | ключ `BATTLE_VERBAL_CAST_BLOCKED` (uk/en) у файлі-сусіді `api-errors-*` (не в `api-errors.ts`: ratchet 633); `verbalBlocked(s)` у `spellBookView.ts` поруч із `noSlot`, кнопка сіра з підказкою | S |
| D5 | `breakFree` (`systems/d20/rules/actions/break-free.ts:84`) кидає d20 без режиму: закутий атакувальник без перешкоди, крит не подвоює кубики | режим кидка з наявного d20-хелпера переваги/перешкоди атаки (restrained → disadvantage), nat 20 подвоює кубики | XS–S |
| D6 | `castSl` без поля в редакторі | **уже зроблено** (`castNum('castSl', true)`, `systems/wfrp/rules/ability-effect-rows.ts:344`, 40be5bde3). Перевірити лише, що поле `qualities` (`input:'strings'`) не губить `QualityRef.minSl` при збереженні (temper-bands); якщо губить — тест + фікс | XS |
| D7 | `endsOnHealed` (infernal tail) знімає рану від будь-якого лікування; RAW — лише закляттям (final-review minor 14) | `healed.fromSpell?: true` у тригері; дані infernal tail | XS |
| D8 | імпорт: ремап `unitId` у опціях `chooseOne` не покритий тестом (P12 D6) | тест на `json-refs` для `summon` всередині `chooseOne` | XS |

Minors 1, 3, 5–7, 9, 12–17 з final-review закриті у fix-wave P12; 8 (крім перешкоди) — теж.

## Рішення за замовчуванням (власник може змінити)

1. **wall-of-ice:** лише панелі (купол/куля не пропонуються — `createTerrain` не входить у `chooseOne`, а клітинки стіни задає шаблон касту — імплементер перевіряє, звідки йде `cells` у `createTerrainCells`, `zone-hazard.ts:271`) → FULL з `reason`. Альтернатива: лишити P `CAST_VARIANT`.
2. **reverse-gravity:** вибір «стеля / відкрите небо» + ввід висоти; відкрите небо = ввести 10.
3. **animate-objects:** блок 5.2 із пам'яті (тексту блоку в репо немає — звірити з PDF SRD 5.2.1); один розмір на каст; к-сть = `floor(mod / per)`, мінімум 1 (RAW дав би 0 для Huge при mod < 3); апкаст шкоди — середнє.
4. **conjure-celestial:** точна половина через формулу; `spell_mod` як нова d20-змінна формул (знадобиться й в A3).
5. **prismatic-spray:** робимо `sourceTurnStart` (S); промінь 8 лишається.
6. **solar/kraken:** спільний `burst.centre`; клітинка приземлення fling — `landNear` як зараз, рятівку кидає той, хто стоїть у вибраній клітинці.
7. **elemental-exhale:** FULL з `reason` (Cold-ініціатива/+1 SL захисту і блок огляду димом не моделюються). Альтернатива: лишити P.
8. **pack-frenzy:** лише `psychologyModel: 'extended'`.
9. **huntmaster-trail:** native (бій), без касту з аркуша; слід — `note`.
10. **cleansing-burn:** підтримка = WFRP-дія з тестом Channelling, +1 раунд за успіх; Endurance — `note`.
11. **centaur:** прямий шлях по шаблону-лінії, FULL з `reason`.
12. **wight:** FULL з `reason` без коду.

## Бюджети (заздалегідь на «так»)

- **OpenAPI** (`lib/server/content/__tests__/openapi*.test.ts`, ліміт 241 100, виміряно 241 057 — запас 43 байти): `segment.remnant` (ZoneTrigger; перевірити, чи йде `$ref`), `burst.centre/excludeTargets`, `moveSelf.to`, `zone.move.carry`, `zone.sustainable`, `summonInline` `huge` + `count.per`, `saveEnds.when` +1 значення, `healed.fromSpell`, WFRP `wfrpCastVariant`, `wfrpPassion.fury`, `wfrpTestMod.vsMark`, `magic.ignore` +`metalAp`. Оцінка +1,5…2,5 KB → новий ліміт ≈ 243,6 KB. Гілка effect-registry-budgets (3a21da4c9, OpenAPI −5,2 KB) дала б запас, якщо злити її раніше.
- **AI** (`lib/constants/ai.ts`, `tool-schemas.test.ts`): нові поля ефектів у реєстрі ефектів, +0,2…0,5 KB.
- **i18n scope** (`lib/i18n/test/route-budgets.ts`): `abilityRegistry`/`abilityEditor` (нові поля, `spell_mod`), `battleActions`/`battleLog` (sustain, carry, fury, burst), `apiErrors` (verbal), WFRP-панель — кілька ключів кожен.
- **file-size:** `lib/utils/spells/model/schema.ts` 498/500 — винести `SummonInlineSchema`(+`SUMMON_INLINE_SIZES`) в окремий файл до правок; `lib/utils/abilities/schema/effects.ts` 632/634; `resolve-effects.ts` 448, `zone-hazard.ts` 461 — без росту понад 500.

## Поза межами

Двері/об'єкти, спорядження в бою, верхові, одержимість (ghost possession), stored spells, пул Fortune, wild-shape, extended/disease-тести.

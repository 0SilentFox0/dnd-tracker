# Покриття здібностей 11b — решта заклинань Grim — дизайн

Дата: 2026-12-05. Гілка `feat/ability-coverage-p11b` (від main `91ed7d118`), робоча тека `../dnd-tracker-p11b`.

**Вхід:** перерахунок `docs/superpowers/research/2026-12-05-p11b-grim-spells-recount/` (README — межа й рішення; `group-A.md`, `group-B.md`, `group-C.md` — рядки, канон, дизайни; далі посилання на id можливостей ведуть туди). Канон: `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md`. Метрика: `pnpm content:coverage --template grim-d100`. Вердикти: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` → `grim-d100.spells`. Дані: `data/templates/grim-d100/spells.json` (+ `units.json`, `i18n/uk.json`).

**План:** `docs/superpowers/plans/2026-12-05-ability-coverage-p11b-grim-spells.md`.

## 1. Мета, поділ, метрика

Межа — README §2: усі D- і S-рядки трьох груп, S–M групи A, plague-mist і дві M-можливості (INV-1, AS-1). Частина ділиться на дві сесії; 11b-1 зливається в локальний main після свого рев'ю, 11b-2 іде новою гілкою `feat/ability-coverage-p11b2` від main (прецедент 11a).

| | FULL | PARTIAL | NONE | NARR | FULL % | F+P % |
|---|---|---|---|---|---|---|
| зараз | 126 | 67 | 27 | 32 | 57,3 | 87,7 |
| **після 11b-1** | **162** | **32** | **24** | **34** | **74,3** | **89,0** |
| **після 11b-2** | **183** | **27** | **8** | **34** | **83,9** | **96,3** |

Знаменник після 11b-1 — 218. Ціль епіку (FULL ≥ 175, NONE ≤ 10, F+P ≥ 208) досягається після 11b-2.

**Арифметика 11b-1:** +36 FULL (група C — 16, з них plague-mist N→F; група B — 20), honest-tongue і truth-bind → NARRATIVE. PARTIAL 67 − 35 = 32, NONE 27 − 1 − 2 = 24. README давав ≈31/25. Різниця в тому, що зміни NARR перенесено в 11b-1 (див. §7), а plague-mist тут теж рахується як N→F.

**Арифметика 11b-2:** +21 FULL (дані 3, S-пакет 12, S–M 4, M 2): N→F 13, P→F 8. N→P 3 (steadfast-ranks, fickle-gift, burrow-pool). NONE 24 − 16 = 8, PARTIAL 32 − 8 + 3 = 27.

## 2. Що перевикористовується

| Потреба | Наявне |
|---|---|
| Черга порчі й хвороб | `wfrpPending`, `mergePending`/`pendingOf` (`magic/spell-state.ts`), `wfrpPersist` (`rules/state-parts.ts`), `settlePendingAilments`, `pending-handler.ts`, `PendingQueue.tsx` |
| Збереження після бою | `persistCharacterResources` (`lib/server/battles/store/persist-resources.ts`), `battleResultOutcome` (`lib/utils/characters/resources/battle.ts`), `PersistPart` (`types-participant.ts`) |
| Бейдж на аркуші | WFRP-слот `RestBadges` (`systems/wfrp/ui/RestBadges.tsx`, `RestPills`), уже рендериться в `SheetIdentityPanel` і видимий ДМу. Новий слот не потрібен |
| Тілесні ефекти | `applyWfrpBodyEffects`, `resisted()` (`magic/body-effects.ts`), `wfrpResistTest` |
| Utility поза боєм | `castUtilityFor` (`lib/server/characters/core/utility-cast-handler.ts`), `resolveSheetTargets`, `lockCharacters`, `castMishap`, хук `systemServer.utilityCast` (`systems/wfrp/server/utility-cast.ts`) |
| Тест-моди й аури | `wfrpTestMod {target, rangeFt}`, `wfrpTestBonus`/`testKeyMatches`/`WFRP_TEST_GROUPS` (`percentile/test-bonus.ts`), `castValueOr` |
| Касти | `wfrpCastModSl`/`incomingCastSl` (`magic/cast-mod.ts`), `chosenSpellOnly` (ядро `cast/state.ts`, уже фільтрує `chooseOne` у `resolve-effects.ts`), `CastValueSchema`/`freezeCastValues`/`castFormulaContext` (11a) |
| Стани | `WFRP_CONDITION_REGISTRY` (`conditions/catalog.ts`), `applyWfrpConditionTo({strength})`, `conditionRules` (`magic/spell-state.ts`), `roundTest`/`moveTest` (11a) |
| Імунітет і психологія | ядровий `flag conditionImmunity` (уже дозволений у грантах), `isPsychImmune` (`traits/passions/effects.ts`), `passionsOf`/`inGroup`/`hatesTarget` (`traits/passions/table.ts`) |
| Теги й фільтри | `targetHasTag` (`magic/index.ts`), `hasCreatureTrait` (`traits/creature.ts`), `filter.tags/sizes/excludeCreatureTypes` (`target-filter.ts`), `zone.barrier` + `zone-barrier.ts` (ядро) |
| Зони | `anchoredZone` + `fireTrigger`, `ZoneTrigger.systemTest` (`zone-fire.ts`, 11a-2), `ZoneTriggerSchema` (`zone-schema.ts`) |
| Бій WFRP | `withArmourWear`/`markedApAt`/`nonMetalApAt` (`combat/participant.ts`), `wardRoll` (`traits/size.ts`), `isFireSpell` (`magic/spell-damage.ts`), `loseWounds` (`combat/direct-damage.ts`), `startDeathTimer` (`combat/critical.ts`), `resolveModeSources` (`percentile/advantage.ts`), `hasMomentum` (`combat/momentum.ts`), `sprintYards` (`combat/movement.ts`, виклик у `server/battle/movement-mutation.ts`), `channelledSl` (`magic/channel.ts`), маркер `disarmed` (`combat/disarm.ts`), `mitigateWfrpDamage` (`combat/mitigate.ts`) |
| Призов і переміщення | `summon` (`lib/utils/abilities/schema/effects.ts`), `teleportSelf` (`spells/model/schema.ts`, рантайм `cast/resolve-effects.ts`), `leaveMap`/`settleReturns` (8b) |
| Метрика | валідатор пакета `scripts/templates/systems/wfrp/{spells,spells-grants,spells-attribute}.ts` + `__tests__/spells.test.ts`, `verdicts.json` |

Нового в ядрі мало. Ядро отримує лише нейтральні поля: `persistAlways`, `AttributeEntry.levels` як `CastValue` і `AttributeEntry.tags`, `ZoneTrigger.who`, `ZoneBarrier.test`, `summon.count`/`teleportSelf.feet`/`maxTargets` як `CastValue`, `summon.at`, `zone.blocksMissiles`. Решта — WFRP.

## 3. Обмеження розміру (ратчет 500 рядків для `lib`, `components`, `app`, `systems`)

- `lib/utils/spells/model/schema.ts` — 799 при ліміті 799. **Перша задача, що чіпає `SpellMagicSchema`** (11b-1, T6), виносить її в новий `lib/utils/spells/model/magic-schema.ts` і реекспортує. **T12 (11b-2)** виносить `ZoneBarrierSchema` у `zone-schema.ts`. Зміни `teleportSelf.feet`, `anchoredZone.radiusFeet` і `zone.blocksMissiles` робляться в межах звільнених рядків. Нове значення пишеться через `pnpm ratchet:file-size --write`.
- `lib/utils/abilities/schema/effects.ts` (831) не росте: `summon.count`/`at` — заміна в рядку + схема в окремому файлі.
- `systems/wfrp/rules/ability-effect-rows.ts` (453) і `traits/psychology.ts` (461): нові рядки реєстру йдуть у новий `systems/wfrp/rules/ability-effect-rows-spell.ts`, який спредиться в наявний масив.
- `utility-cast-handler.ts` (394): резолв цілей хука виноситься в сусідній хелпер.
- `scripts/templates/systems/wfrp/spells.ts` (816) ратчет не покриває, але нові перевірки все одно йдуть у `spells-grants.ts`/`spells-attribute.ts` або новий `spells-zone.ts`.

## 4. Можливості 11b-1

Формат: **форма → де живе → читач → валідатор → i18n → рядки**.

### 4.1 Хвости 11a-2

- **M3 — черга не губиться без `persistResources`** (робити першим). `RuleSystemParticipant.persistAlways?: readonly PersistPart[]` (ядро, `types-participant.ts`). `wfrpPersist` ділиться: fortune/fate лишаються в `persist`, `wfrpPending` іде в `persistAlways` (`wfrpPersistPending`). `persistCharacterResources`: `hasParts` ураховує обидва списки. Фільтр героїв: `persistResources || clearInspiration || always-частини змінили ресурси`. Коли тумблер вимкнено, пишеться `{ ...before, ...ключі, які змінили always-частини }`, без логу `BATTLE_RESULT`. `battleResultOutcome` при ввімкненому тумблері проганяє обидва списки. Рядків не закриває.
- **SB-log.** У `body-effects.ts` для `wfrpAilment inflict` на цілі, яка не є героєм-персонажем (`basicInfo.sourceType !== CHARACTER`), пишеться `battleWfrp.log.ailmentNpc` замість `pendingAilment`, і черга не заповнюється. i18n: 1 ключ uk/en.
- **M7 — бейдж черги.** WFRP `RestBadges` додає пігулку «до застосування» (☠ +N / хвороби: k), коли `SHEET_SLOT.read(sheet.systemSlot).pending` не порожній і глядач — ДМ або власник. Дані вже є в слоті (ними користується `CorruptionBlock`). Сповіщення ДМу (варіант 2 з group-C) не робимо. i18n: `rest.badges`-подібний ключ у неймспейсі WFRP.

### 4.2 Тілесні ефекти й utility (група C)

| id | Форма | Читач | Валідатор | Рядки |
|---|---|---|---|---|
| E-CT | `TestSchema` += `by?: 'caster'` (WFRP `ability-effects.ts`) для `wfrpCorruption`/`wfrpAilment`/`wfrpCleanse` | `resisted()` → `gate()`: `by:'caster'` — кидає кастер (`wfrpResistTest` з кастером як суб'єктом), **успіх** вмикає ефект. Лог `battleWfrp.log.casterGate` | поле дозволено | mending-gleam |
| E-AIL | `WfrpAilmentSchema` += `count?: 1..3`, `perSl?: 1..6` | `applyOne` додає `bonusFor(count, perSl, sl)` записів (клемп `AILMENTS_MAX`). `settlePendingAilments` лікує найстаріші | — | draw-the-poison |
| E-SD | `casterCost?: { damage: string(≤20, dice-формула), per: 'item' }` на `wfrpAilment`/`wfrpCleanse` | після застосування до цілі кастер отримує `Σ max(0, roll − FB)` за кожен знятий предмет через `loseWounds` → `applyDamageConsequences` (без TB/AP). Поза боєм — у патч `hp` ресурсів кастера | формула за `orFormula` | draw-the-poison |
| E-UT | хук `utilityCast` отримує `targets: { participant, resources }[]` | `castUtilityFor` резолвить цілі (`resolveSheetTargets`) і тоді, коли закляття має тілесні ефекти й система має `utilityCast`. Хук повертає `Record<characterId, patch>`. Хендлер блокує й пише кожну ціль | — | cleansed-slate |
| E-FUM | `wfrpCorruption.onFumble?: { roll: '1d10', who: 'casterAndTargets' }` | хук отримує `mishap: boolean` (уже є `castMishap(cast)`); при мішапі ставить у чергу `+roll` кастеру й цілям | поле дозволено | cleansed-slate |
| E-CH | — | `chooseOne` вже фільтрується ядром (`chosenSpellOnly`). Перевірити, що WFRP power (`heal` з `spellRoll`) і `cast.effects` бачать лише обрану опцію; `dice ≥ 1`, коли `heal` лише в опції | `choiceIssues`: опції `heal` (`spellRoll`) і `wfrpAilment`/`wfrpCleanse` дозволені | gentle-hands |
| E-CLN | `wfrpCleanse.ifClean?: { testMod: { test: '*', sl: 1..3 }, rounds: 1..3 }` | `cleanse.ts`: якщо після зняття станів у цілі не лишилося жодного, `upsertTimedEffect` з `wfrpTestMod` на `rounds` | поле дозволено | cradle-relief |
| E-FPG | `wfrpFortune.onlyAtZero?: true` | одна функція `fortuneGateBlocked(caster, effects)` у `magic/fortune-spell.ts`; викликається в WFRP-тесті касту (бій) і в `utilityCast`/каст-тесті поза боєм. Відмова — `WFRP_ERRORS.FORTUNE_NOT_ZERO` / `REJECT` | поле дозволено | loaded-fate |
| E-PSY | **дешевший шлях, ніж `wfrpPsychologyBlock`:** наявний `flag conditionImmunity` з WFRP-ключами `hatred`, `animosity`, `psychology` (= усі) | `passionsOf` і `isPsychImmune` пропускають заблоковане (`psychBlocked(ps, id, kind)` у `passions/effects.ts`). Працює і з гранту, і з `sheetEffect.modifiers` (прапорець статичний) | ключі імунітету = стани WFRP ∪ ці три | soothing-hush (+ `note` про сон), hearth-cheer (+ дані: `wp`→`wpb`, Fel-аура `rangeFt {cast:'fb*3'}` для обох сторін) |
| E-TS | `WFRP_TEST_GROUPS` += `resistMagic`, `corruption` | `wfrpResistTest` передає `groups:['resistMagic']`. Тест порчі (`corruption/exposure.ts`, шлях `grantCorruption`) читає `wfrpTestBonus` зі `sheetActiveEffects` персонажа з `groups:['corruption']` | ключі груп дозволено в `wfrpTestMod.test` | warding-knot (дані: прибрати `wfrpCastMod incoming` і `endurance +2`) |
| E-ARM | `wfrpArmourWear { amount: 1..3, material?: 'soft', location: 'random' }` (ворожий spell-ефект) | через `cast.effects`, як `wfrpCleanse`: `withArmourWear` на випадковій локації з броньою матеріалу | native, enemy | quick-mould |

### 4.3 Зони й стани-носії (групи B і C)

- **anchoredZone у Grim (E-AURA = E-ZONE).** Валідатор (`spells-zone.ts`) пускає `anchoredZone` у `spellEffects`: тригери з `systemTest`, ефекти — стани WFRP, `heal {formula}`, `when`. `radiusFeet` приймає `CastValue` (заморожується при касті, клемп 5..60). Тривалість — `{formula}`. Перевірити, що формула `heal` рахується від власника зони. Рядки: soil-vigour (`onTurnStart heal {formula:'wpb'}`, `when not targetHasTag undead/construct`; «торкається землі» — `note`), scale-mirage (дані: тривалість `{formula:'wpb'}`; аура 5 фт `onTurnStart systemTest endurance challenging` → `blinded`), plague-mist.
- **ZoneTrigger.who (TB-3, перенесено з 11b-2).** `who?: { tags?: string[]; exceptTags?: string[] }` у `zone-schema.ts`; `zone-fire.ts` перевіряє тим самим `hasTag`, що й `zone-barrier.ts`. Потрібен plague-mist (Nurgle імунні) — тому в 11b-1.
- **E-ZSTR.** `applyCondition.strength?: number | { formula }` у тригері зони (ядро, `zone-schema.ts`), рахується від власника зони й передається в `applyWfrpConditionTo({ strength })` через системний хук стану. Рядок: briar-thicket (дані: прибрати attribute при касті; `onEnter`/`onMove` з `systemTest {athletics, hard}` → bleeding + entangled зі `strength {formula:'wp'}`).
- **Стани-носії (E-CAR, E-NAU).** У `WFRP_CONDITION_REGISTRY` додаються два стани без штрафів і маркерів: `spellbound` (службовий носій `rounds`/`roundTest`/`moveTest`, `endTest: null`) і `nausea` (`rounds`, `endTest: null`). У `wfrpOnTurnEnd`: носій `nausea`, який цього ходу атакував або біг (`lastHand`/`moveMode`), кидає Average Endurance, провал → +1 Stunned. Валідатор: `spellbound` дозволено лише разом із `roundTest`/`moveTest`. i18n: назви обох станів (uk/en), іконки — наявна загальна. Рядки: honeyed-surrender (`spellbound` + `roundTest {endurance, challenging, roundStart, loseTurn}` замість `stunned`), plague-mist (`anchoredZone {radiusFeet:{cast:'wpb*3'}, rounds:{formula:'wpb'}, onTurnStart:{systemTest:{endurance, hard}, who:{exceptTags:['nurgle','undead','construct']}, effects:[applyCondition nausea]}}`; Besmirched — `note`).

### 4.4 Бойові гранти й ефекти (група B)

| id | Форма і де | Читач | Рядки |
|---|---|---|---|
| E-SUF | грант `wfrpSuffocate {}` (WFRP) | хук початку ходу WFRP: −1 Wound через `loseWounds` → `applyDamageConsequences`; на 0 — Unconscious і `startDeathTimer(TB раундів)` | throttling-dark, ore-wrench (+ ворожий грант `wfrpArmour` +1, ключ `AR` → `SUFFOCATE`) |
| E-WARD | `wfrpWard.vs.fire?: true` | `wardRoll(..., { fire })`; шкода заклять передає `fire: isFireSpell(...)`, вогняне дихання — `breath === 'fire'` | cinder-mantle |
| E-CHAN | spell-ефект `wfrpChannelGain { perWounds: 2 }` | після `wfrpSoakSpellDamage`: `floor(wounds/2)` додається в `channelledSl` кастера (клемп `CHANNEL_MAX_SL`); −1 max Wounds цілі за кожні 2 — через наявний райдер `maxHpBoost reduce` | soul-draw (ключ `MC` → `CHANNEL_POOL`) |
| E-CASTAURA | `wfrpCastMod.rangeFt?: number \| CastValue` (лише з `direction:'incoming'`) | **дешевше, ніж `target:'all'`:** `incomingCastSl` додатково бере носіїв, чий `rangeFt` покриває будь-кого з `occupants`/цільових клітинок (`footprintDistance`). Без мапи — лише прямі цілі | spellward-shout |
| E-TAG + TAG-1 (перенесено з 11b-2) | `CREATURE_TRAITS` += `daemonic`, `bestial`, `construct`, `mutant`, `unstable`, `ethereal`. `targetHasTag(p, tag) = hasCreatureTrait(p, tag) \|\| (не персонаж && inGroup(p, tag))` (`inGroup` уже порівнює назву й `creatureType` для Hatred; герої-персонажі в fallback не входять). Фільтр на рівні цілі: `SpellMagic.tagged?: { only?: string[]; except?: string[]; bonus?: { tags: string[]; perSl: 1..3 } }` (ядро, `magic-schema.ts`, ключі непрозорі) і `AttributeEntry.tags?: { only?; except? }` | `wfrpSpellPower` пропускає шкоду для цілей поза `only`/в `except`, `bonus` додає `floor(sl/perSl)` Wounds тегованим; `attribute.ts` фільтрує записи з `tags`. Риси в `units.json`: 3 фієнди → `daemonic`, юніти Beasts → `bestial`, конструкти → `construct` | spirit-pyre (тут), spirit-whirl, howling-skull, бар'єри (11b-2) |
| E-ATTRSL | `AttributeEntry.levels` приймає `CastValue` (клемп 1..6) | `attribute.ts` заморожує `{cast}` через `freezeCastValues` | blinding-standard (`{cast:'1+floor(sl/2)'}`, коло навколо себе) |
| E-SIZE | `filter.sizes.max` приймає `'belowCaster'` (ядро, `primitives.ts`) | `target-filter.ts` порівнює `magic.targetSize(target)` з розміром кастера | gentle-beast |
| E-KILL | `wfrpPassion.slAfterKill?: 2` | **У ядрі немає системного хука вбивства, а `grantAbility` не виконується з тригерів.** Тому WFRP-атака (`resolve-attack` melee/ranged), коли ціль після удару вибуває й `inGroup(target, group)`, ставить атакувальнику `wfrpState.hatredKill = group`. `setup.ts` бере `slAfterKill` замість `HATRED_SL_BONUS`. Вбивство закляттям не рахується (`note`) | hate-the-wicked |
| E-ADV | грант `wfrpDenyAdvantage { attackerTags: string[] }` | у джерелах переваги атаки (`resolveModeSources` у melee/ranged setup) атакувальник із тегом не отримує `advantage` проти носія | reaper-blade |
| E-BEL | `CREATURE_TRAITS` += `belligerent` | `fear.ts`/`psychology.ts`: імунітет до Fear, поки `hasMomentum` | feral-surge (+ `flag noSpellcasting` у гранті; Lore і Striding Gait — `note`) |
| E-TAL | `TALENT_KINDS` += `strongLegs` | `movement-mutation.ts`: при спринті з талантом SL = `max(sl, одиниці кидка)` | stag-leap (стрибки — `note`; ключ `NARR` → `STRONG_LEGS`) |
| E-WL | `TALENT_KINDS` += `warLeader` | Leadership-передача Momentum (`momentum-mutation.ts`) пише отримувачу `wfrpState.fearTestBy = id`; тест страху (`psych-test.ts`) бере Leadership носія, поки той активний і не Broken/Afraid. Скидається в кінці раунду | brow-blaze |
| E-ONHIT | `wfrpWeaponQuality.onHit?: { remove?: string[]; block?: string[] }` | `resolve-attack` після влучання знімає стани з цілі (`reduceWfrpCondition`); `block` не дає цій зброї накладати перелічені стани | frostbite-bolt |

## 5. Можливості 11b-2 (група A)

| id | Форма і де | Читач / валідатор | Рядки |
|---|---|---|---|
| TB-1 | — (ядро вже має `zone.barrier`) | валідатор: зона з `barrier` = механіка (як `murk-bank`), `template` з `range: 0`, сторона `all`. Перевірити, що WFRP-каст створює зону без цілей | quiet-circle, eightfold-seal, sanctum-glow (+ `who.tags` для Broken) |
| LINE-1 | — | валідатор пускає `shape: 'line'` (довжина `{formula}` у фт) | howling-skull, threshold-line |
| TB-2 | `ZoneBarrier.test?: { test: string; difficulty?: string }` (ядро; схема переїжджає в `zone-schema.ts`) | `zone-barrier.ts`: крок через межу → `magic.tested?.resistTest` мовера; провал — крок заблоковано. Без системи тестів — бар'єр абсолютний | threshold-line (лінія з бар'єром: undead — тест Cool challenging, construct — абсолютний; два записи `who`) |
| DMGTAG-1 | `SpellMagic.tagged` з 11b-1 | — | spirit-whirl (зняти `filter.tags`, `attribute broken 1`, `tagged.only ['undead']`), howling-skull (`tagged.except ['undead']`, `attribute.tags.except`; тест `cool`, бо ключа `psychology` у `WFRP_TEST_KEYS` немає) |
| EXEC-1 | spell-ефект `wfrpSlay { ifZeroWounds?: true }` | той самий шлях смерті, що й від шкоди (`applyDamageConsequences` зі статусом DEAD), без Ward і soak; «не піднімається» — `note` | mercy-stroke, unmake-minor-fiend |
| RIDER-1 | ефект із `target:'self'` + `onSuccess: true` у ворожому закляті | валідатор: `chooseOne` з грантами на `self` дозволено поруч із ворожим `systemTest opposed`; рантайм застосовує після виграного тесту | unmake-minor-fiend (`tags daemonic` + `sizes.max medium`) |
| DIS-1 | `AttributeEntry.condition` приймає маркер `disarmed` (WFRP `MARKER_KEYS`); `resolution.systemTest.slPenaltyPer?: 1..6` | `attribute.ts` ставить маркер ефектом (`disarmed`, як у `combat/disarm.ts`); тест цілі −1 SL за кожні N SL касту | slip-grip (ключ `NARR` → `DISARM`) |
| CASTSL-1 | `teleportSelf.feet`, `summon.count`, `targeting.maxTargets` приймають `CastValue` (рядок замінюється, файли не ростуть) | заморожуються при касті (`freezeCastValues(castFormulaContext(caster, sl))`), клемп до меж схеми. Валідатор пускає `{cast}` у цих трьох полях | short-step, grave-rising, bone-binding |
| DT-1 | — | валідатор: `teleportSelf` як support на `self`. dark-door: `surprised` в `attribute` дозволено для `template` навколо кастера (range 0), порядок «стани → стрибок» | short-step, dark-door, burrow-pool (→ P) |
| SM-2 | див. CASTSL-1 | — | grave-rising (`1+sl+floor(sl/2)`), bone-binding (`wpb+sl`, `chooseOne` скелет/зомбі) |
| SM-1 | `summon.at?: 'target'` | рантайм призову ставить по одному призваному в Engage з кожною ціллю; валідатор пускає `summon` з `targeting enemy` лише разом з `at:'target'` | crawling-plague (перенаправлення — `note`) |
| GS-1 | — | валідатор пускає `grantSpell` (ядро, бій); WFRP-каст наданого закляття | fickle-gift → P |
| RDR-1 | **WFRP-локально замість ядрового `guard.mode`:** грант `wfrpMartyr {}` на союзнику, джерело гранту = кастер | `mitigateWfrpDamage` і `wfrpSoakSpellDamage`: шкода носію до поглинання переходить джерелу; той поглинає TB + FB + AP своєї локації | shouldered-pain |
| CB-1 | `CREATURE_TRAITS` += `corrosiveBlood` | при пораненні носія (`MitigateResult.attackerUpdate`/хук пошкодження) — один кидок 1d10 усім в Engage. Валідатор: `chooseOne` з опціями `grantAbility` і `wfrpAilment cure` | acid-veins |
| INV-1 | грант `applyCondition invisible` (ядровий стан уже ховає жетон) | WFRP: атаки й ворожі закляття не можуть цілити носія (перевірка цілі в атаці й `resolveSpellTargets` через системний хук `magic.targetable?`); стан знімається після атаки або касту носія. Second Sight — `note` | cloak-of-nothing (ключ `INV`) |
| AG-1 (додано 2026-12-06, запас за NONE) | грант `wfrpAttackGate { test: 'cool', difficulty: 'average' }` (WFRP spell-ефект) | той самий хук `magic.targetable?`/перевірка цілі, що й INV-1: при оголошенні атаки чи ворожого закляття на носія атакувальник кидає тест; провал — дію не витрачено, лог `battleWfrp.log.attackGateFailed`, треба обрати іншу ціль. Overcast тривалості — як у благословень 11a | shame-ward-boon (ключ `ATTACK_GATE`, N → F) |
| AS-1 | `zone.blocksMissiles?: { groups: string[] }` (ядро, ключі груп непрозорі) | WFRP ranged: якщо ціль у такій зоні або відрізок атакувальник–ціль перетинає її коло, а група атаки є в `groups`, — шкоди немає. Лог `battleWfrp.log.missileBlocked` | shaft-turning (ключ `MC` → `MISSILE_WARD`) |
| Юніти | `units.json`: `shadow-steed` (кінь + `sense darkvision`, `wfrpPsychology fear 1`, `wfrpCreature painless`, `wfrpWard 9`, атаки `magical`), `white-wolf` (на основі `gaunt-wolf`: WS 45, WP 35, `wfrpPassion frenzy`, `wfrpSize large`, укус +6 `magical`); риси-теги юнітам (`daemonic` у 3 фієндів, `bestial` у Beasts, `construct`) | валідатор юнітів | night-mount, pack-howl |

## 6. Дані й вердикти за рядками

**11b-1, FULL (36):**
- група C, D (4): leaf-light-tread (`sheetEffect {formula:'ag'} minute` + `wfrpTestMod {test:'track', sl:-3, target:'allEnemies'}`), hush-field (`wp`→`wpb`; два `wfrpTestMod {test:'magick', difficultyStep:1, target:'allAllies'|'allEnemies', rangeFt:{cast:'wpb*3'}}`; перевірити, що `allAllies` включає носія), surface-stride (`sheetEffect {formula:'fb'} minute`, `targeting self`), beastsense (`targeting {kind:'ally', range:5}` + `note`). FULL за прецедентом SRD `water-walk`.
- група C, можливості (12): mending-gleam, honeyed-surrender, loaded-fate, cradle-relief, warding-knot, quick-mould, gentle-hands, soothing-hush, hearth-cheer, cleansed-slate, draw-the-poison, plague-mist (N→F).
- група B, D/V (3): gloom-sight (дальність до максимуму схеми), lattice-snare (`filter.excludeCreatureTypes ['Beasts']`), flare-flash (коло навколо себе, `range {formula:'wpb*3'}`, `maxTargets` максимум, `note` про погляд).
- група B, можливості (17): throttling-dark, ore-wrench, soil-vigour, scale-mirage, briar-thicket, blinding-standard, spellward-shout, spirit-pyre, hate-the-wicked, reaper-blade, feral-surge, stag-leap, gentle-beast, soul-draw, cinder-mantle, frostbite-bolt, brow-blaze.

**11b-1, лише дані (вердикт PARTIAL лишається):** gilded-javelin (+ attribute `bleeding 1`), static-cage (прибрати Ward від дальніх, якого немає в каноні; механіка AP за матеріалом — поза 11b), carrion-cloud (прибрати шкоду при касті, удар — в `onTurnEnd`).

**11b-1, вердикти й ключі:** honest-tongue, truth-bind → NARRATIVE (ключ `NARR`, соціальний допит). Ключі: furnace-burst `MC` → `CENTRE,ZONE_DMG`, slip-grip `NARR` → `DISARM`, shame-ward-boon `NARR` → `ATTACK_GATE` (лишається NONE), threshold-line `NARR` → `TB`.

**11b-2, FULL (21):** night-mount, pack-howl, wild-ally (`fb*10` → `fb*6`), quiet-circle, eightfold-seal, sanctum-glow, spirit-whirl, howling-skull, mercy-stroke, unmake-minor-fiend, short-step, dark-door, grave-rising, bone-binding, slip-grip, crawling-plague, shouldered-pain, acid-veins, threshold-line, cloak-of-nothing, shaft-turning, shame-ward-boon (AG-1, додано 2026-12-06 — 22 рядки).

**11b-2, N→P (3):** steadfast-ranks (грант `note` «Drilled» → native), fickle-gift (GS-1), burrow-pool (DT-1, миттєвий телепорт; відкладений вихід DT-2 — поза 11b).

**Нові юніти** (`shadow-steed`, `white-wolf`) і риси-теги в `units.json` у метрику юнітів не входять (README §3.5).

## 7. Корекції відносно README

1. **M7:** нового слота `partyBadges` не треба. WFRP уже має слот `RestBadges`, який рендериться в `SheetIdentityPanel` для ДМа. DM-список персонажів системного слота не має — його не чіпаємо.
2. **E-PSY:** замість нового ефекту `wfrpPsychologyBlock` — наявний `flag conditionImmunity` з трьома WFRP-ключами. Він уже статичний і дозволений у грантах та модифікаторах аркуша.
3. **E-KILL:** ядровий тригер `kill` не має системного хука, а `grantAbility` не виконується з тригерів. Тому вбивство фіксує WFRP-атака. Вбивство закляттям іде в `note`.
4. **E-CASTAURA:** замість `target:'all'` розширено `incomingCastSl` (покриття носієм за `rangeFt`).
5. **TAG-1 і TB-3 перенесено в 11b-1:** їх потребують spirit-pyre (теги daemonic/undead + групи) і plague-mist (імунітет Nurgle у тригері зони).
6. **NARRATIVE для honest-tongue і truth-bind — у 11b-1.** Це лише зміна вердикту, і цифри README для 11b-1 (NARR 34) уже її передбачали.
7. **RDR-1:** WFRP-локальний грант `wfrpMartyr` у двох точках поглинання WFRP замість ядрового `guard.mode:'preSoak'`, бо `guard` працює лише в d20-атаці й після поглинання.
8. **Ратчет розміру:** `SpellMagicSchema` і `ZoneBarrierSchema` виносяться з `schema.ts` (799/799), рядки реєстру — в новий файл (§3).

## 8. Межі системи й ратчети

- Ядро не називає WFRP. Нові ядрові поля (`persistAlways`, `AttributeEntry.levels/tags`, `SpellMagic.tagged`, `ZoneTrigger.who`, `applyCondition.strength` у тригері, `ZoneBarrier.test`, `filter.sizes.max:'belowCaster'`, `CastValue` у `feet/count/maxTargets`, `summon.at`, `zone.blocksMissiles`, `magic.targetable?`) мають нейтральні назви, а ключі тегів, тестів і груп у них непрозорі.
- Усе WFRP-специфічне — у `systems/wfrp`: схеми `wfrp*`, рядки реєстру, стани `spellbound`/`nausea`, читачі.
- Ратчети `system-imports-exempt`, `system-literals-exempt`, `i18n-exempt`, `cyrillic-comments` лише зменшуються. Помилки WFRP — у `WFRP_ERRORS`.
- **Міграції немає.** Нових бойових маршрутів немає: усе йде через наявні каст, хід, рух і атаку (`runBattleMutation`, дельти). Новий HTTP-маршрут не потрібен.

## 9. Ризики

- **M3:** при вимкненому тумблері не можна записати fortune/fate. Тест: тумблер off → у ресурсах змінено лише `wfrpPending`.
- **E-CH:** якщо WFRP power-шлях читає `spellEffects` повз `chosenSpellOnly`, gentle-hands вилікує і рани, і хворобу. Тест на обидві опції.
- **`inGroup` як fallback тегу** може зачепити зайвих (слово в назві). Fallback діє лише для не-персонажів. Тест: герой «Undead Hunter» не має тегу `undead`, юніт з `creatureType` Restless Dead — має.
- **anchoredZone у Grim** вмикає шкоду зони через загальний `dealDamage` без поглинання WFRP (E-ZDMG поза 11b). Валідатор не пускає `dealDamage` у тригерах anchoredZone Grim.
- **Стани `spellbound`/`nausea`** з'являються в діалозі станів ДМа. Це прийнятно: їх можна зняти вручну.

## 10. Питання власнику (з рекомендацією за замовчуванням)

1. Utility-рядки поза боєм (surface-stride, beastsense, leaf-light-tread) — FULL за прецедентом SRD (рекомендовано, README §3.1).
2. «Нещодавно отримана» порча (cleansed-slate, mending-gleam) — FULL з `note` (рекомендовано).
3. hate-the-wicked — вбивство закляттям не підсилює Hatred (`note`). Альтернатива — системний хук `onKill` у ядрі (+S, торкається `run-abilities.ts`).
4. Злиття — 11b-1 у локальний main після рев'ю, 11b-2 новою гілкою (рекомендовано).

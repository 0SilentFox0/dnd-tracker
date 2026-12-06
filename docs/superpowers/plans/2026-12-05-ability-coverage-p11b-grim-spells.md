# Покриття здібностей 11b — решта заклинань Grim — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`. Агенти (Sonnet) запускають лише точкові тести (`pnpm test:related <files>` / `pnpm test:run <file>`) і `pnpm exec eslint --fix <touched>`. Заборонено: повний `test:run`, `git stash/reset/checkout/clean` і рев'ю після кожної задачі. Коміт робиться наприкінці кожної задачі з email із `git config user.email` гілки. Робота лише в `../dnd-tracker-p11b`: 11b-1 на `feat/ability-coverage-p11b`, 11b-2 на `feat/ability-coverage-p11b2` від main після злиття 11b-1. Фінальні гейти (повний `test:run`, `tsc`, `cycles`, ратчети, lint за теками) запускає контролер.

**Goal:** закрити рядки заклинань Grim з межі README §2: хвости 11a-2 і бойовий S-пакет груп B/C (11b-1), призов, бар'єри, телепорти, страта, невидимість і щит від стріл групи A (11b-2).

**Spec:** `docs/superpowers/specs/2026-12-05-ability-coverage-p11b-grim-spells-design.md`. У ній схеми полів (§4–5), перевикористання (§2), ліміти розміру (§3) і дані за рядками (§6). **Вхід:** `docs/superpowers/research/2026-12-05-p11b-grim-spells-recount/` (канон і сторінки за рядком — у `group-*.md`).

## Global Constraints

- **Міграцій немає.** Нових бойових і HTTP-маршрутів немає. Учасники змінюються лише в наявних пайплайнах (`runBattleMutation`, дельти).
- **Ядро не називає систем.** Жодних `'wfrp'` і `kind ===` у ядрі, жодних імпортів `@/systems/*` поза згенерованими коренями. Ратчети систем, i18n і кирилиці лише зменшуються.
- **Новий тип ефекту WFRP** = Zod-схема (`systems/wfrp/rules/ability-effects.ts`) + рядок реєстру в новому `systems/wfrp/rules/ability-effect-rows-spell.ts` (спредиться в масив `ability-effect-rows.ts`; той файл не росте) + ключі i18n у `messages/uk` і `messages/en` + підсумок.
- **Ліміт 500 рядків** (`lib`, `components`, `app`, `systems`; `ratchets/file-size-exempt.json` лише зменшується). `lib/utils/spells/model/schema.ts` (799/799) росте лише після виносу (T6, T12). `lib/utils/abilities/schema/effects.ts` (831), `traits/psychology.ts` (461), `utility-cast-handler.ts` (394) не ростуть понад ліміт.
- **Валідатор пакета:** нові перевірки йдуть у `scripts/templates/systems/wfrp/{spells-grants,spells-attribute}.ts` або новий `spells-zone.ts`, а не в `spells.ts` (816). Тести — `scripts/templates/systems/wfrp/__tests__/spells.test.ts`.
- **Дані рядка** (`data/templates/grim-d100/spells.json`) оновлює та задача, що дає йому механіку. Тест пакета має пропускати оновлений рядок. Вердикти й метрику оновлює лише остання задача половини.
- Помилки WFRP — у `WFRP_ERRORS`. Коментарі англійською й мінімальні. JSON-поля необов'язкові й зворотно сумісні.

## Review Focus

1. M3: тумблер `persistResources` off — у ресурси пишеться лише `wfrpPending`, fortune/fate не чіпаються; on — як раніше.
2. Тілесні ефекти: `by:'caster'` вмикає ефект лише на успіх кастера; `casterCost` іде через `applyDamageConsequences`.
3. `chooseOne` з `heal`/`wfrpAilment`: виконується лише обрана опція.
4. Теги: `targetHasTag` не ловить зайвих через `inGroup`; d20-кампанії з `zone.barrier who.tags` поводяться як раніше.
5. Нові ядрові поля нейтральні; d20-каст з ними або без них байт-у-байт той самий.
6. Стани `spellbound`/`nausea` без штрафів; `nausea` кидає тест лише після атаки або бігу.

---

## 11b-1 (сесія 1)

**Очікувано після 11b-1:** 126/67/27/32 → **162/32/24/34** (FULL 74,3 %, F+P 89,0 %). Рядки — спека §6.

### Task 1: хвости 11a-2 — M3, SB-log, M7

**Files:** `lib/utils/rules/systems/types-participant.ts` (`persistAlways?`), `lib/server/battles/store/persist-resources.ts`, `lib/utils/characters/resources/battle.ts` (`battleResultOutcome` проганяє обидва списки), `systems/wfrp/rules/state-parts.ts` (`wfrpPersist` → `wfrpPersist` + `wfrpPersistPending`), `systems/wfrp/index.ts`, `systems/wfrp/rules/magic/body-effects.ts`, `systems/wfrp/ui/RestBadges.tsx`, `messages/{uk,en}/battleWfrp.json` + неймспейс аркуша WFRP. Tests: `lib/server/battles/store/__tests__/persist-resources*.test.ts`, `systems/wfrp/rules/__tests__/state-parts.test.ts`, `magic/__tests__/body-effects.test.ts`, `systems/wfrp/ui/__tests__/RestBadges.test.tsx`.

- [ ] M3: тумблер off, герой із чергою `{corruption: 2}` → ресурси = `{...before, wfrpPending}`, fortune не змінився, лог `BATTLE_RESULT` не пишеться. Тумблер off без черги → апдейту немає. Тумблер on → як раніше (регресія). d20 (без `persistAlways`) → як раніше.
- [ ] SB-log: septic-bloom на NPC → лог `ailmentNpc`, черга NPC порожня. На героя-персонажа → `pendingAilment`, як раніше.
- [ ] M7: аркуш із `pending {corruption:2, ailments:[1]}` → пігулка для ДМа й власника; для стороннього глядача й без черги — немає.
- [ ] `pnpm test:related <touched>` → PASS. Коміт `fix(p11b): persist pending queue without resources, npc ailment log, pending badge`.

### Task 2: тілесні ефекти — тест кастера, кількість хвороб, ціна кастера (E-CT, E-AIL, E-SD)

**Files:** `systems/wfrp/rules/ability-effects.ts` (`TestSchema.by?`, `WfrpAilmentSchema.count?/perSl?`, `casterCost?` на `wfrpAilment`/`wfrpCleanse`), `magic/body-effects.ts` (`resisted` → `gate`; кількість; ціна), `magic/cleanse.ts` (ціна за знятий стан), `magic/pending-ailments.ts` (лікування N найстаріших), `scripts/templates/systems/wfrp/spells-grants.ts`, i18n журналу. Дані: mending-gleam, draw-the-poison.

- `gateEffect(effect, target, ps, ctx, lines): boolean` — `by:'caster'`: кидає кастер, `true` при успіху; інакше — старий опір цілі (інвертований).
- `casterCostOf(cost, removed, caster, rng): number` = Σ `max(0, roll − FB)`.

- [ ] mending-gleam `wfrpCorruption {delta:-1, test:{test:'channelling', difficulty:'veryHard', by:'caster'}}`: успіх кастера (preset) → черга −1; провал → нічого; без `by` → поведінка 11a-2.
- [ ] draw-the-poison `wfrpAilment {cure, disease, count:1, perSl:2}`, SL 4 → 3 записи cure; settle лікує 3 найстаріші хвороби.
- [ ] `casterCost {damage:'1d10', per:'item'}`, знято 2 предмети, кидки 7 і 3, FB 4 → кастер −3 Wounds через `applyDamageConsequences` (без TB/AP); 0 знятих → без шкоди.
- [ ] Валідатор: `by:'caster'` → OK; `casterCost` з невідомою змінною → issue.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b): caster-gated body effects, ailment counts and caster cost`.

### Task 3: utility поза боєм — цілі хука й бекфайр мішапу (E-UT, E-FUM)

**Files:** `lib/server/systems/types.ts` (`utilityCast` отримує `targets`, `mishap`; повертає `Record<characterId, patch>` — старий одиночний патч лишається сумісним), Create `lib/server/characters/core/utility-cast-targets.ts` (резолв і блокування цілей; `utility-cast-handler.ts` не росте), `systems/wfrp/server/utility-cast.ts`, `ability-effects.ts` (`wfrpCorruption.onFumble?`), валідатор. Дані: cleansed-slate.

- [ ] cleansed-slate на союзника (дотик) поза боєм → черга −1 (−1 за +2 SL) у ресурсах **цілі**, кастер без змін; обидва рядки заблоковано в транзакції.
- [ ] Мішап (`castMishap`) з `onFumble {roll:'1d10', who:'casterAndTargets'}` → кастер і ціль отримують +roll у черзі; без мішапу — нічого.
- [ ] Закляття без тілесних ефектів → цілі не резолвляться (як раніше). d20 без `utilityCast` → як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b): utility cast targets and fumble backfire`.

### Task 4: вибір, чистота, ворота Fortune, знос броні (E-CH, E-CLN, E-FPG, E-ARM)

**Files:** `scripts/templates/systems/wfrp/spells.ts` → `choiceIssues` винести в `spells-grants.ts` (опції `heal` з `spellRoll`, `wfrpAilment`, `wfrpCleanse`), WFRP power-шлях (`magic/spell-damage.ts`/`wfrpSpellPower` — переконатися, що читається відфільтрований `chosenSpellOnly`), `magic/cleanse.ts` (`ifClean`), `magic/fortune-spell.ts` (`fortuneGateBlocked`) + WFRP-тест касту в бою + шлях поза боєм, `WFRP_ERRORS.FORTUNE_NOT_ZERO`, `ability-effects.ts` (`wfrpArmourWear`) + `combat/participant.ts` (`withArmourWear`), вхід `cast.effects` в `magic/attribute.ts`, рядки реєстру, i18n. Дані: gentle-hands, cradle-relief, loaded-fate, quick-mould.

- [ ] gentle-hands `optionIndex 0` → лише heal FB; `optionIndex 1` → лише запис cure у черзі, HP без змін; без `optionIndex` → відмова, як у наявного `chooseOne`.
- [ ] cradle-relief: ціль з 1 станом → знято, таймер `wfrpTestMod {test:'*', sl:1}` на 1 раунд; ціль із 2 станами → знято 1, таймера немає.
- [ ] loaded-fate: Fortune кастера 1 → відмова з кодом; 0 → каст і `wfrpFortune` +1 (+1 за 2 SL).
- [ ] quick-mould на ціль зі шкіряною бронею → −1 AP на одній локації (preset); ціль без м'якої броні → лог «нічого не гниє».
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b): heal/cure choices, clean bonus, fortune gate, armour rot`.

### Task 5: психологія й групи тестів (E-PSY, E-TS)

**Files:** `systems/wfrp/rules/traits/passions/effects.ts` (`psychBlocked(ps, id, kind)`; `isPsychImmune` через нього), `traits/passions/table.ts` (`passionsOf(p, ps?)` пропускає заблоковані — точково в місцях виклику Hatred/Animosity, `psychology.ts` не росте), валідатор ключів `conditionImmunity` (стани WFRP ∪ `hatred|animosity|psychology`), `percentile/test-bonus.ts` (`WFRP_TEST_GROUPS` += `resistMagic`, `corruption`), `magic/resist-test.ts` (`groups`), `corruption/exposure.ts` + `server/corruption-handler.ts` (бонус тест-модів аркуша з групою `corruption`), i18n. Дані: soothing-hush, hearth-cheer, warding-knot.

- [ ] soothing-hush: `wfrpCleanse psychology` + грант `flag conditionImmunity ['psychology']` FB×6 раундів → нова Fear під час дії не накладається; після кінця — накладається.
- [ ] hearth-cheer: модифікатор аркуша `conditionImmunity ['hatred','animosity']` → `hatesTarget` false, Animosity не стріляє; Fel-аура дає +1 SL союзнику й ворогу в межах FB ярдів.
- [ ] warding-knot: `wfrpTestMod {test:'resistMagic', sl:2}` → +2 SL на `wfrpResistTest`, 0 на звичайний Endurance; `{test:'corruption', sl:2}` → +2 SL на тест порчі при settle.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b): psychology immunity keys and resist/corruption test groups`.

### Task 6: магія за тегами — винос `SpellMagicSchema`, теги WFRP, рівні формулою, розмір відносно кастера (TAG-1, E-TAG, E-ATTRSL, E-SIZE)

**Files:** Create `lib/utils/spells/model/magic-schema.ts` (`SpellMagicSchema` переїжджає + `tagged?`; `schema.ts` реекспортує; `pnpm ratchet:file-size --write`), `lib/utils/spells/model/attribute-schema.ts` (`levels: CastValue`, `tags?`), `lib/utils/spells/model/primitives.ts` + `lib/utils/battle/spell/target-filter.ts` (`sizes.max: 'belowCaster'`), `systems/wfrp/rules/trait-kinds.ts` (`CREATURE_TRAITS` += 6), `magic/index.ts` (`targetHasTag`), `magic/spell-damage.ts` (`tagged`), `magic/attribute.ts` (заморожування `levels`, фільтр `tags`), `data/templates/grim-d100/units.json` (риси-теги: 3 фієнди `daemonic`, Beasts `bestial`, конструкти), валідатор (`spells-attribute.ts`), i18n рис. Дані: spirit-pyre, blinding-standard, gentle-beast.

- [ ] `targetHasTag(crimson-fiend, 'daemonic')` → true; `(skeleton, 'undead')` → true; герой-персонаж «Undead Hunter» з `'undead'` → false (fallback `inGroup` лише для не-персонажів, спека §9); орк-юніт з `'orc'` → true.
- [ ] spirit-pyre: усі в зоні 1d10 без TB/AP; демон/нежить ще `ablaze` (`attribute.tags.only`); орк +SL Wounds (`tagged.bonus`), людина — ні.
- [ ] blinding-standard `levels {cast:'1+floor(sl/2)'}`, SL 4 → 3 Blinded; 9 → клемп 6 (у межах `WFRP_CONDITION_MAX_LEVEL`).
- [ ] gentle-beast: кастер Average, звір Small → ціль OK; звір Average → відкинуто.
- [ ] Ядро: d20-закляття з `tagged`/`levels` числом → як раніше; `schema.ts` < 799.
- [ ] `pnpm test:related` → PASS. `pnpm cycles` чистий. Коміт `feat(p11b): tag-aware spell damage and attribute, wfrp creature tags`.

### Task 7: зони Grim і стани-носії (E-AURA/E-ZONE, TB-3, E-ZSTR, E-CAR, E-NAU)

**Files:** Create `scripts/templates/systems/wfrp/spells-zone.ts` (`anchoredZone` у `spellEffects`; тригери без `dealDamage`), `lib/utils/spells/model/zone-schema.ts` (`ZoneTrigger.who?`, `applyCondition.strength?`), `lib/utils/spells/model/schema.ts` (`anchoredZone.radiusFeet: CastValue` — заміна в рядку), `lib/utils/battle/spell/zone-fire.ts` (фільтр `who`; `strength` від власника), `anchored-zone.ts` (заморожування радіуса), `systems/wfrp/constants/conditions.ts` + `conditions/catalog.ts` (`spellbound`, `nausea`), хук кінця ходу WFRP (`nausea`), `spells-attribute.ts` (`spellbound` лише з `roundTest`/`moveTest`), i18n станів. Дані: soil-vigour, scale-mirage, briar-thicket, plague-mist, honeyed-surrender.

- [ ] soil-vigour: союзник у радіусі WPB ярдів на початку свого ходу лікує WPB; нежить — ні; поза радіусом — ні.
- [ ] scale-mirage: ворог в Engaged на початку ходу провалив Endurance → `blinded`; тривалість WPB раундів.
- [ ] briar-thicket: вхід у зону, провал Athletics hard → bleeding 1 + entangled, `entangledStrength` = WP кастера.
- [ ] plague-mist: провал Hard Endurance → `nausea`; носій атакував і провалив Average Endurance наприкінці ходу → +1 stunned; не атакував і не біг → тесту немає; тег `nurgle` → тригер не стріляє.
- [ ] honeyed-surrender: `spellbound` + `roundTest loseTurn` → провал пропускає хід, штрафів до тестів немає.
- [ ] d20-зона з `who`/`strength` відсутніми → як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b): grim anchored zones, zone trigger tags, carrier and nausea states`.

### Task 8: шкода, оберіг, пул і аура касту (E-SUF, E-WARD, E-CHAN, E-CASTAURA)

**Files:** `systems/wfrp/rules/ability-effects.ts` (`wfrpSuffocate`, `wfrpWard.vs.fire`, `wfrpChannelGain`, `wfrpCastMod.rangeFt`), хук початку ходу WFRP (`conditions/tick.ts` або `spell-rules.ts`), `combat/direct-damage.ts`/`combat/critical.ts` (використання), `traits/size.ts` (`wardRoll` + `fire`), `magic/spell-damage.ts` (`fire`, пул), `magic/channel.ts`, `magic/cast-mod.ts` (`incomingCastSl` з покриттям), рядки реєстру, валідатор (`spells-grants.ts`), i18n. Дані: throttling-dark, ore-wrench (+ ворожий `wfrpArmour` +1), cinder-mantle, soul-draw, spellward-shout.

- [ ] throttling-dark: носій на початку ходу −1 Wound; на 0 — unconscious і таймер смерті TB раундів; ефект скінчився — без втрат.
- [ ] cinder-mantle `vs.fire`: вогняне закляття → кидок ward; невогняне магічне → ні; вогняне дихання → так.
- [ ] soul-draw: ціль втратила 5 Wounds → пул кастера +2 SL (клемп); 1 Wound → 0.
- [ ] spellward-shout: ворог кастує в союзника в межах FB ярдів від носія → −2 SL; ціль далі → 0; без мапи — лише коли ціль — сам носій.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b): suffocation, fire ward, channel gain, cast ward aura`.

### Task 9: таланти, риси, Hatred після вбивства, удар зброєю (E-KILL, E-ADV, E-BEL, E-TAL, E-WL, E-ONHIT)

**Files:** `systems/wfrp/rules/trait-kinds.ts` (`belligerent`; `TALENT_KINDS` += `strongLegs`, `warLeader`), `ability-effects.ts` (`wfrpPassion.slAfterKill`, `wfrpDenyAdvantage`, `wfrpWeaponQuality.onHit`), `combat/resolve-attack/{setup,melee,ranged}.ts` (`hatredKill`, перевага, `onHit`), `traits/fear.ts` (Belligerent), `traits/psych-test.ts` (`fearTestBy`), `server/battle/momentum-mutation.ts`, `server/battle/movement-mutation.ts` (Strong Legs), `state.ts` (`hatredKill`, `fearTestBy` + скидання в `wfrpResetState`), рядки реєстру, i18n. Дані: hate-the-wicked, reaper-blade, feral-surge (+ `flag noSpellcasting`), stag-leap, brow-blaze, frostbite-bolt.

- [ ] hate-the-wicked: до вбивства +1 SL проти групи; атака вбила члена групи → наступні атаки +2 SL; вбивство не члена групи → +1.
- [ ] reaper-blade: undead атакує носія з Momentum → перевага не рахується; живий ворог → рахується.
- [ ] feral-surge: Belligerent з Momentum → тест Fear не кидається; без Momentum → кидається.
- [ ] stag-leap: спринт, кидок 47 при SL 1 → SL 7; без таланту → 1.
- [ ] brow-blaze: союзник, якому передано Momentum через Leadership, тестує страх Leadership носія; носій Broken → Cool союзника.
- [ ] frostbite-bolt: влучання сокирою знімає `bleeding` з цілі; ця сокира не накладає `bleeding`.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b): hatred after kill, advantage denial, belligerent, strong legs, war leader, on-hit quality`.

### Task 10: дані, вердикти, метрика й документація 11b-1

**Files:** `data/templates/grim-d100/spells.json` (D-рядки й виправлення зі спеки §6), `verdicts.json`, `docs/architecture/{abilities,rule-systems,battle}.md`, `docs/STATUS.md`, `lib/onboarding/whats-new.ts` + `messages/*/whatsNew.json` (бейдж черги на аркуші).

- [ ] Дані: leaf-light-tread, hush-field, surface-stride, beastsense, gloom-sight, lattice-snare, flare-flash; виправлення gilded-javelin, static-cage, carrion-cloud.
- [ ] Вердикти: 36 рядків → FULL; honest-tongue, truth-bind → NARRATIVE; ключі з §6.
- [ ] `pnpm content:coverage --template grim-d100` → **162/32/24/34**. Якщо розбіжність більша за ±2, записати перелік рядків у звіт.
- [ ] Тести пакета й coverage → PASS. Коміт `chore(p11b): grim spell data, verdicts, coverage and docs for 11b-1`.

**Після 11b-1 (контролер):** гейти, Opus-рев'ю, `/simplify`, злиття в локальний main, нова гілка `feat/ability-coverage-p11b2`, нова сесія.

---

## 11b-2 (сесія 2)

**Очікувано після 11b-2:** ~~183/27/8/34~~ перераховано 2026-12-06 від факту 11b-1 (160/33/25/34): +21 FULL і shame-ward-boon (AG-1) → **182/29/8/34** (FULL 83,5 %, F+P 96,8 %).

### Task 11: заклинання-бар'єри й лінія (TB-1, LINE-1, DMGTAG-1)

**Files:** `spells-zone.ts` (зона з `barrier` = механіка; `template` range 0; `shape:'line'`), WFRP-каст (зона створюється без цілей), дані. Дані: quiet-circle, eightfold-seal, sanctum-glow (`barrier enter` + `onTurnStart who.tags` → broken), spirit-whirl, howling-skull.

- [ ] quiet-circle: нежить не входить і не виходить; жива істота — так; зона створюється на порожньому полі.
- [ ] sanctum-glow: демон не входить; нежить усередині на початку ходу → broken; союзник — ні.
- [ ] spirit-whirl: усі в зоні broken 1, шкода лише нежиті. howling-skull (лінія WP ярдів): шкода й стан не-нежиті, нежить — нічого.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b2): barrier spells and line templates in grim`.

### Task 12: тест перетину бар'єра (TB-2)

**Files:** `lib/utils/spells/model/schema.ts` → `ZoneBarrierSchema` переїжджає в `zone-schema.ts` (+ `test?`), `lib/utils/battle/spell/zone-barrier.ts` (`magic.tested?.resistTest`), валідатор, `pnpm ratchet:file-size --write`. Дані: threshold-line.

- [ ] threshold-line: нежить, провал Cool challenging → крок заблоковано; успіх → проходить; конструкт → заблоковано завжди.
- [ ] d20 із `test` у бар'єрі → бар'єр абсолютний, без винятку.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b2): barrier crossing tests`.

### Task 13: страта, самогрант, роззброєння (EXEC-1, RIDER-1, DIS-1)

**Files:** `ability-effects.ts` (`wfrpSlay`), `magic/attribute.ts` (маркер `disarmed`), вхід `cast.effects`, рантайм `onSuccess` для `self` у ворожому закляті (`spell/cast/*`, нейтрально), `resolution.systemTest.slPenaltyPer` (ядро, `schema.ts` у межах звільнених рядків), валідатор, i18n. Дані: mercy-stroke, unmake-minor-fiend, slip-grip.

- [ ] mercy-stroke: ціль на 0 Wounds → DEAD; ціль з Wounds > 0 → нічого.
- [ ] unmake-minor-fiend: демон Medium програв opposed Endurance → знищено, кастер обирає +10 до характеристики на WPB раундів; виграв → нічого; Large → відкинуто фільтром.
- [ ] slip-grip: провал Dex challenging → маркер `disarmed` (атака основною рукою заблокована); SL касту 4, `slPenaltyPer 2` → тест цілі −2 SL.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b2): slay, self rider on success, disarm`.

### Task 14: SL у формулах верхнього рівня, телепорти, кількість призову (CASTSL-1, DT-1, SM-2)

**Files:** `lib/utils/spells/model/schema.ts` (`teleportSelf.feet: CastValue`), `lib/utils/abilities/schema/effects.ts` (`summon.count: CastValue`), `targeting.maxTargets: CastValue` (місце схеми), заморожування при касті (`cast/resolve-effects.ts`, `targeting/resolve.ts`), `spells-grants.ts` (`castValueIssues` пускає ці три поля), валідатор `teleportSelf` + `surprised` для dark-door. Дані: short-step, dark-door, burrow-pool, grave-rising, bone-binding.

- [ ] short-step `feet {cast:'(wpb+sl)*3'}`, WPB 4, SL 2 → 18 фт; клемп до 1000.
- [ ] dark-door: суміжні вороги отримують surprised, потім кастер телепортується на WP ярдів.
- [ ] grave-rising `count {cast:'1+sl+floor(sl/2)'}`, SL 4 → 7; SL 9 → клемп 10.
- [ ] d20 із числовими `feet`/`count`/`maxTargets` → як раніше.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b2): cast-time sl in teleport, summon count and max targets`.

### Task 15: призов біля цілі, позичене закляття, нові юніти (SM-1, GS-1)

**Files:** `effects.ts` (`summon.at?` — без росту файлу), рантайм розміщення призову (ядро, поруч із цілю), валідатор (`summon` з `targeting enemy` лише з `at:'target'`; `grantSpell`), WFRP-каст наданого закляття, `data/templates/grim-d100/units.json` (`shadow-steed`, `white-wolf`) + `i18n/uk.json`. Дані: crawling-plague, fickle-gift, night-mount, pack-howl, wild-ally (`fb*6`).

- [ ] crawling-plague, 2 цілі → 2 рої, кожен в Engage зі своєю ціллю; тривалість WPB.
- [ ] fickle-gift: надане закляття кастується в бою як вивчене.
- [ ] Юніти проходять валідатор юнітів; shadow-steed має darkvision, Fear 1, Painless, Ward 9+.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b2): summon at target, granted spells, shadow steed and white wolf`.

### Task 16: Martyr і Corrosive Blood (RDR-1, CB-1)

**Files:** `ability-effects.ts` (`wfrpMartyr`), `combat/mitigate.ts` (`mitigateWfrpDamage`), `magic/spell-damage.ts` (`wfrpSoakSpellDamage`), `trait-kinds.ts` (`corrosiveBlood`) + хук поранення, `choiceIssues` (`grantAbility` + `wfrpAilment cure`), i18n. Дані: shouldered-pain, acid-veins.

- [ ] shouldered-pain: удар 12 по носію → кастер поглинає TB + FB + AP і втрачає залишок; носій без змін. Шкода закляття → так само.
- [ ] acid-veins: носія поранено → один кидок 1d10 кожному в Engage; не поранено → нічого.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b2): martyr damage redirect and corrosive blood`.

### Task 17: невидимість WFRP і тест, щоб атакувати (INV-1, AG-1)

**Files:** `lib/utils/rules/systems/types-magic.ts` (`targetable?(attacker, target)`), перевірка цілі в атаці WFRP і в `resolveSpellTargets` (через хук), зняття стану після атаки або касту носія, валідатор, i18n. Дані: cloak-of-nothing.

- [ ] Ворог не може обрати носія ціллю атаки чи закляття; союзник може.
- [ ] Носій атакує → стан знято.
- [ ] d20 `invisible` → як раніше.
- [ ] AG-1 shame-ward-boon (грант `wfrpAttackGate {test:'cool', difficulty:'average'}`, той самий хук цілі): ворог цілить носія атакою чи закляттям → тест Cool; провал — дію не витрачено, лог `attackGateFailed`; успіх — атака йде. Союзник — без тесту. Дані рядка.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b2): wfrp invisibility`.

### Task 18: щит від стріл (AS-1)

**Files:** `zone-schema.ts`/`schema.ts` (`zone.blocksMissiles?` у межах звільнених рядків), WFRP ranged (`combat/resolve-attack/ranged.ts`; геометрія відрізок–коло — перевикористати наявний хелпер ліній сітки), валідатор, i18n `missileBlocked`. Дані: shaft-turning.

- [ ] Лучник поза зоною стріляє в ціль у зоні → без шкоди, лог. Ціль поза зоною, лінія не перетинає зону → звичайна шкода. Вогнепальна зброя або праща → звичайна шкода.
- [ ] `pnpm test:related` → PASS. Коміт `feat(p11b2): arrow shield zone`.

### Task 19: дані, вердикти, метрика й документація 11b-2

**Files:** `spells.json` (steadfast-ranks: грант `note` Drilled), `verdicts.json`, `docs/architecture/*.md`, `docs/STATUS.md`.

- [ ] Вердикти: 22 рядки → FULL (з shame-ward-boon); steadfast-ranks, fickle-gift, burrow-pool → PARTIAL; ключі shaft-turning `MISSILE_WARD`, slip-grip `DISARM`.
- [ ] `pnpm content:coverage --template grim-d100` → **182/29/8/34**. Якщо розбіжність більша за ±2, записати перелік рядків.
- [ ] Тести пакета й coverage → PASS. Коміт `chore(p11b2): grim spell data, verdicts, coverage and docs for 11b-2`.

**Після 11b-2 (контролер):** гейти, Opus-рев'ю, `/simplify`, `git mv` спеки й плану в `docs/archive/superpowers/` у коміті злиття, деплой, публікація шаблону Grim, живий прогін (plague-mist, spirit-pyre, quiet-circle, short-step, cloak-of-nothing).

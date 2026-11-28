# Gap analysis: HOMM5 spells (55), HOMM5 skills (120), 5e SRD feats (21)

Scope: prod dumps spells-homm.json, skills-homm.json, feats-srd.json. Read-only. Status = what the stored data already does through the engine (not what the engine could do). F = FULL, P = PARTIAL, N = NONE. F* = full through a non-ability mechanism.

Engine facts established (code refs):
- `note` effect = log line only (`registry/effects/index.ts:142`, apply returns `participants` unchanged + `📜 name: text`). Zero mechanics; a pure DM reminder.
- `mark` = timed buff/debuff keyed `markKey(markId)` (stacks, counted); read only by condition `hasMark` and `damageBonus.perMark` (`collect-modifiers.ts:190`). With `amount` it becomes a held-die (Bardic Inspiration style). Nothing else reads marks.
- `randomOf` = pick one of >=2 non-random effects at apply time; fully implemented (registry `randomOf`), cannot nest or contain spell-only effects in abilities.
- All 16 distinct flag keys used by the three datasets have a runtime consumer (see section 3). No unread flag in this slice.
- All 15 trigger events in `TriggerSchema` have an emitter (`battleStart` join-triggers/start handler, `roundStart/End`, `turnStart/End`, `attack/hit` attack process, `kill/lethalDamage` run-abilities, `spellCast` cast/finish, `moraleCheck` systems/morale apply-pending, `bonusAction/action` ability-action mutations, `passive` = collectModifiers). No dead trigger.
- School mastery (die d6/d8/d10 by branch level, +1 die per 3 hero levels) and school spell access (levels 1-2/1-4/1-5) are NOT abilities: `systems/skilltrees` `learnedSpellIdsFromNodes` + `schoolMasteryFromLearned` (`lib/utils/spells/model/dice.ts`) derive them from `branchLevel` nodes + `mainSkill.spellGroupId`. The 12 "Базова/Просунута/Експертна магія X" skills only carry a descriptive `note`.
- HOMM composition = `d20` base + 6 modules (morale, retaliation, unitstacks, ...). Flags `minMorale/noNegativeMorale/changeMorale/modifyStat morale` live in the morale module, `counterAttack` in retaliation, `guaranteedHit` consumer in `systems/d20/rules/attack/resolve.ts`. They work in HOMM but would be silently unread in a campaign without those modules.

## 1. Totals

| Set | Total | FULL | PARTIAL | NONE | Note |
|---|---|---|---|---|---|
| HOMM5 spells | 55 | 51 | 3 (Корені, Ляльковод, Шал: data issues only) | 1 (Телепортація) | summons F for the spell part; unit abilities unverified |
| HOMM5 skills | 120 | 116 (incl. 16 F*: 12 mastery via tree, 4 grantedSpellId) | 2 (Зехір, Постріл по 2 цілям) | 2 (Компенсація, Обраний елементаль) | |
| SRD feats | 21 | 5 | 6 (Alert, Inspiring Leader, Magic Initiate x4) | 10 | 3 of the NONE are expressible with current engine (data bugs) |

World-map / economy category: ZERO HOMM5 skills or spells touch the adventure map, resources, scouting or movement economy. All 120 skills and 55 spells are battle-only. The requested "HoMM world/economy" category is empty in this dataset; there is also no engine support for it (no out-of-combat effect target; abilities only fire on battle events, the only non-battle event is none). If such skills are added later, the missing capability is `no-out-of-combat-effect` (abilities have no non-battle trigger and no world-map/campaign-resource effect).

Skill vocabulary actually used (120 skills, 144 ability rows): passive 71, hit 15, bonusAction 12, spellCast 10, action 6, attack 6, kill 6, moraleCheck 2, battleStart 1, roundStart 1, lethalDamage 1. Effects: damageBonus 22, note 19, spellTargeting 12, resistance 7, modifyStat (initiative 6, spellSlots 5, armor 4, morale 4, actionsPerTurn 3, critThreshold 2, maxHp 1, maxTargets 1), dealDamage 8, dot 5, heal 3, raiseDead 3, summon 3, counterAttack 3, advantageForAttackers 3, changeMorale 3, grantAction 2, advantage 2, disadvantage 2, mark 2, others 1 each.
Spell vocabulary (55): targeting enemy 19, ally 14, template 8, self 6, allEnemies 3, area/allAllies/allAlliesDead/allyDead/everyone 1; resolution auto 42, save 13; effects dealDamage 19, modifyStat 13, applyCondition 9, heal 5, summon 6, hot 3, dot 2, resistance 3, damageBonus 3, flag 5 kinds, phantom/charm/berserk/cleanse/changeMorale 1, note 1.

## 2. Missing capabilities (sorted by item count)

| # | Key | Items | Examples | What to add |
|---|---|---|---|---|
| 1 | `choice-bound-variable` (no way to bind a feat choice, e.g. spellcasting ability or chosen ASI ability, into formulas/DC) | 5 | Magic Initiate x4 (casting ability), Inspiring Leader (uses max(wis,cha) instead of chosen), Irresistible Offense (extra dmg = chosen ability score) | choice kind `ability` whose id is exposed as formula var `choice_<id>_mod/score` and as `grant.dcAbility` source |
| 2 | `no-after-roll-override` (reroll / keep-better / floor on d20 or damage dice, convert miss to hit) | 4 | Peerless Aim (miss->hit), GWF (1-2 as 3), Savage Attacker (roll twice), Improve Fate (+/-2d4 on any d20 test) | effect `rerollDamage {mode: floor|twice}` on `hit` before damage; `attack` trigger `after` with `result: miss` + effect `convertMissToHit`; reaction window (exists for Counterspell) generalised to `d20Test` |
| 3 | `data-written-as-note-engine-can` | 3 | Truesight 60 (flag `sense` exists), Spell Recall (spellCast spellLevels 1-4 + chance 25 + restoreSpellSlot), Overwhelming Strike (hit + condition `critical` + dealDamage) | data fix only |
| 4 | `no-teleport-effect` (teleportSelf is spell-only and self-only) | 2 | Телепортація (ally to any cell), Blink Steps (30 ft after Attack/Magic action) | ability effect `teleport {feet?, target: self|eventTarget}` + cell pick UI; trigger `afterAction` (or reuse `action` after) |
| 5 | `slot-level-restore` (restoreSpellSlot always restores lowest level first) | 2 | Spell Recall (same level as spent), Пожирач (no choice) | `restoreSpellSlot.level: 'sameAsCast' | n` |
| 6 | `no-random-spell-pick` | 1 | Компенсація (random spell L1-3 on attack) | `castSpellOnHit` with `levels: [1,3]` + `random: true`, or randomOf over `grantCast` |
| 7 | `no-multi-school-unlock` / `unlock-by-skill-only-one-group` | 1 | Зехір (learn all schools) | `skill.spellGroupIds[]` or ability effect `unlockSchool {groupId|all, upToLevel}` read by learnedSpellIdsFromNodes |
| 8 | `baked-stat-ignores-attackKind` | 1 | Постріл по 2 цілям (+1 maxTargets ranged only) | validator: reject `attackKind` on baked stats, or read maxTargets via per-attack `collectModifiers({stat:'maxTargets', attackKind})` (`attack/max-targets.ts` uses `attacker.combatStats.maxTargets`) |
| 9 | `no-ignore-resistance-flag` | 1 | Boon of Irresistible Offense (B/P/S ignores resistance) | flag `ignoreResistance {damageTypes|physical}` read in `resistance/index.ts` |
| 10 | `no-lighting-condition` + `no-invisible-on-light` | 1 | Boon of Night Spirit | condition `inLight: dim|dark` from map terrain `obscured`/light layer; `applyCondition invisible` already exists as key but breaks-on-action rule absent |
| 11 | `no-initiative-swap` | 1 | Alert | effect `swapInitiative {with: willingAlly}` at `battleStart` (needs ally consent UI) |
| 12 | `no-passive-conditional-advantage` + grapple actions | 1 | Grappler (documented gap in abilities.md l.89) | `advantage` flag accepts `condition`-driven passive (condition `targetHasCondition grappled` exists but flag only fires from triggers), unarmed attack option |
| 13 | `content-gap-unit-library` | 1 | Обраний елементаль (no spell in library, DM adds manually) | add 5th summon spell or `chooseOne` over four `summon` options (SpellEffect `chooseOne` exists, spell-only) |
| 14 | `no-out-of-combat-effect` (HoMM economy/movement/scouting) | 0 in this slice | - | see section 1 |

Notes on categories the lead asked about:
- `no reaction trigger`: HOMM data needs none; reactive behaviour (Контр-атака, Готовність, Колюча броня, Шипи, Вибух мани) is already expressed with `attack/hit role:target` triggers and flags. Only Boon of Fate needs a true cross-creature reaction.
- `no per-spell-school modifier`: NOT missing. `damageBonus.filter.school`, `trigger.school`, `resistance.school`, `spellTargeting.school` all exist and are used (Божа сила, Пекельна сила, Поступ смерті, Повелитель життя, Зехір, Пірокінез, Благословення).
- `no army/unit-stack effect`: not needed by this slice (no HOMM stack-size skills in dump; stacks belong to the `unitstacks` module).
- `no persistent zone`: NOT missing (`targeting.zone`, `anchoredZone`, `burst`, `createTerrain`); Вогняна стіна uses `zone {rounds:3}` + spellDamage hazard.
- `no choice`: spell `chooseOne`/`inputDice` exist (spell-only); abilities have no choice effect; feats have `choices` (option/feat/abilityScore/spell/skill) but see key 1.

## 3. Unread flags / unfired triggers / dead legacy fields

Flag keys used (consumer found by grep outside schema/describe/editor):
advantage (attack/bonus-math, critical, event-roll-mode), advantageForAttackers (bonus-math, harmful-flags, d20 conditions), attackHitsAllEnemies (attack-phase/targets.ts), banishSummons (summon/ability-summons.ts), counterAttack (attack/counter-strike.ts), disadvantage, disadvantageForAttackers (bonus-math, d20), extraSummons (ability-summons.ts), guaranteedHit (systems/d20 resolve.ts only), lifesteal (attack/process/hit-effects.ts), minMorale + noNegativeMorale (systems/morale effective-morale), resistance (battle/resistance), seeEnemyHp (battle/view/visibility.ts), spellTargeting (spell/spell-targeting.ts; consumed ONLY for `targeting.kind` ally|enemy - not template/area/chain, and filter not applied), conditionImmunity (immunities.ts, d20 conditions apply), sense/twoWeaponFighting (feats) via d20/registry.
Unread flags: NONE in this slice.
Unfired triggers: NONE (all 15 events have emitters). Caveat: `bonusAction`/`action` only fire from the player-activated ability-action mutation, never automatically.
Vocabulary NOT present (would block future content): trigger `miss`, `damageTaken` (generic, only hit role:target), `heal`, `moveStart/cellEnter`, `saveMade/saveFailed`, `concentrationBroken`, `rest`, `reaction` (no ability can be fired in another creature's turn except via attack/hit/spellCast/kill triggers).
Dead legacy skill fields (all 120 rows): `spellEnhancementTypes` = [] on every row, `spellEnhancementData` = {} on every row, `spellEffectIncrease/spellTargetChange/spellAdditionalModifier/spellNewSpellId` null/mirror. grep finds NO engine consumer of `spellEnhancement*`, `spellEffectIncrease`, `spellTargetChange`, `spellAdditionalModifier` (only schema/Prisma/import/editor). `spellNewSpellId` is only written (mirrors `grantedSpellId`). LIVE legacy: `grantedSpellId` (4 skills: Вічне світло, Корені лісу, Маркел: Поклик Аватара, Призив Фенікса -> `learnedSpellIdsFromNodes`, all ids exist in spells-homm) and `spellGroupId`/`spellId` (null in data; raise group to basic mastery).
All `spellIds` / school ids referenced by skill abilities exist in spells-homm (checked: 0 dangling).

## 4. Data bugs (engine can express it, data wrong or inconsistent)

1. Корені (spell #19): description "cannot move" but effects lack `applyCondition immobilized` (key `EffectMarker.IMMOBILIZED` exists and `grid/path.ts` reads it).
2. Ляльковод (#22) and Шал (#53): description says "not on heroes", data has `affectsHeroes: true` (flag name means "affects heroes"). Decide which is canon.
3. Магічний імунітет (#23): description "control conditions", data `conditionImmunity conditions:'all'` (broader, includes debuffs like slow).
4. Boon of Truesight, Boon of Spell Recall (approx), Overwhelming Strike: written as placeholder `note` though flag `sense`/spellCast+restoreSpellSlot/critical+dealDamage can express them.
5. Placeholder notes: 18 feats carry a `note` whose text is just the feat name (Alert "Alert", all boons, Grappler, GWF, Inspiring Leader, Magic Initiate x4, Savage Attacker). Alert and Inspiring Leader also have a real ability next to the placeholder (duplicate rows). Remove placeholders; keep one `note` with the unimplemented rule text or nothing.
6. 4 skills with `grantedSpellId` also carry a redundant `note` "Дає закляття X" (Вічне світло, Корені лісу, Маркел, Призив Фенікса); 12 school-mastery skills carry notes that look like effects but do nothing (mechanic is in the tree). Mark them so editors do not think they are unimplemented.
7. Постріл по 2 цілям: `attackKind: ranged` on a baked stat likely ignored (applies to melee too). Verify with a test; if confirmed it is an engine gap (key 8) rather than data.
8. Phoenix/Avatar/elemental summon spells: description promises "respawns once per battle", "fire immunity", "scales with caster level" - scaling exists (`scaleSummon` in summon/ability-summons.ts) but respawn/immunity live on the unit rows (not in this slice, unverified).
9. Skills that name spells by raw cuid in `spellIds` (Беатріс, Вічні воїни, Отрута природи, Повелитель X, ...) are brittle on reseed/clone; prefer `school` or stable slug where the engine allows (`spellCast.school` exists; `spellTargeting.school` exists; `extraSummons`/`castSpellOnHit` only take ids).

## 5a. Spells (55) - F=FULL P=PARTIAL N=NONE

- F Аватар (L4) summon via unitId (unit-side abilities not verified)
- F Армагеддон (L5) 
- F Блискавка (L2) 
- F Божественна відплата (L5) 
- F Божественна сила (L1) 
- F Вампіризм (L5) 
- F Відродження лісу (L5) 
- F Вічне світло (L4) 
- F Вогняна куля (L3) 
- F Вогняна стіна (L3) 
- F Воскресіння (L5) 
- F Глибока заморозка (L5) 
- F Дух лісу (L3) 
- F Землетрус (L4) 
- F Імплозія (L5) 
- F Кам'яна шкіра (L3) 
- F Кам'яні шипи (L1) 
- F Коло зими (L3) 
- F Колючі лози (L2) 
- P Корені (L1) DATA: no immobilized condition (desc says cannot move)
- F Крижаний болт (L2) 
- F Ланцюгова блискавка (L4) 
- P Ляльковод (L5) DATA/desc conflict: desc "not on heroes", data affectsHeroes=true
- F Магічний імунітет (L4) 
- F Метеоритний дощ (L4) 
- F Місячний промінь (L2) 
- F Немічність (L2) 
- F Ослаблення (L1) 
- F Очищення (L2) 
- F Поспіх (L1) 
- F Потойбічна стріла (L1) 
- F Праведна міць (L3) 
- F Призив Фенікса (L5) summon via unitId (unit-side abilities not verified)
- F Прикликання елементаля: Вогонь (L3) summon via unitId (unit-side abilities not verified)
- F Прикликання елементаля: Вода (L3) summon via unitId (unit-side abilities not verified)
- F Прикликання елементаля: Земля (L3) summon via unitId (unit-side abilities not verified)
- F Прикликання елементаля: Повітря (L3) summon via unitId (unit-side abilities not verified)
- F Прокляття Потойбіччя (L5) 
- F Регенерація (L2) 
- F Рій ос (L3) 
- F Розсіяність (L3) 
- F Сліпота (L4) 
- F Слово лікування (L1) 
- F Слово світла (L5) 
- F Смуток (L3) 
- F Сплутування (L3) 
- F Сповільнення (L1) 
- F Страждання (L3) 
- N Телепортація (L4) note-only; teleportSelf is self-only, no ally/chosen-cell teleport
- F Ухилення (L3) 
- F Фантом (L4) 
- F Хвиля зцілення (L4) 
- F Чума (L2) 
- P Шал (L4) DATA/desc conflict: desc "not on heroes", data affectsHeroes=true
- F Шторм природи (L5) 

## 5b. Skills (120)

- F #0 Аграїл: Полум'яна аура [passive]
- F #1 Айвен: Перший постріл [attack,passive]
- F #2 Ангел Хранитель [action]
- F* #3 Базова магія Природи (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #4 Базова магія Світла (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #5 Базова магія Темряви (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #6 Базова магія Хаосу (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F #7 Базова стрільба [passive]
- F #8 Базове лідерство [passive]
- F #9 Базовий захист [passive]
- F #10 Базовий напад [passive]
- F #11 Беатріс: Подвійні пута [passive]
- F #12 Битва до останнього [lethalDamage]
- F #13 Благословення [passive]
- F #14 Божа сила [passive]
- F #15 Бронебійний снаряд [hit]
- F #16 В яблучко [attack]
- F #17 Вибух мани [spellCast]
- F #18 Вигнання [passive]
- F #19 Відбиваюча стріла [hit]
- F #20 Відкриття воріт (Базовий) [bonusAction]
- F #21 Відкриття воріт (Експерт) [bonusAction]
- F #22 Відкриття воріт (Просунутий) [bonusAction]
- F #23 Відновлення [passive]
- F #24 Відплата [passive]
- F* #25 Вічне світло (grantedSpellId live in learnedSpellIdsFromNodes; note redundant)
- F #26 Вічні воїни [passive]
- F #27 Вогняна атака [hit]
- F #28 Всезнання (Базовий) [passive]
- F #29 Всезнання (Експерт) [passive]
- F #30 Всезнання (Просунутий) [passive]
- F #31 Гнів праведний [passive]
- F #32 Гнів природи [passive]
- F #33 Годрик: Непохитний [passive]
- F #34 Готовність [attack]
- F #35 Даруючий благословення [passive]
- F #36 Даруючий захист [passive]
- F* #37 Експертна магія Природи (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #38 Експертна магія Світла (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #39 Експертна магія Темряви (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #40 Експертна магія Хаосу (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F #41 Експертна стрільба [passive]
- F #42 Експертне лідерство [passive]
- F #43 Експертний захист [passive]
- F #44 Експертний напад [passive]
- F #45 Жага крові (Базовий) [kill]
- F #46 Жага крові (Експерт) [kill]
- F #47 Жага крові (Просунутий) [kill]
- F #48 Жорстокість [attack]
- F #49 Завзятість [bonusAction]
- P #50 Зехір: Учень усіх шкіл all-school unlock is DM-manual note (skill has no spellGroup); rest of ability FULL (first-cast-per-school bonus, slots by hero_level)
- F #51 Знак мага [bonusAction]
- F #52 Ізабель: Сурми світанку [battleStart]
- F #53 Колюча броня [hit]
- N #54 Компенсація note only (random spell L1-3 on attack); castSpellOnHit takes fixed spellIds
- F #55 Контр-атака (Базовий) [passive]
- F #56 Контр-атака (Експерт) [passive]
- F #57 Контр-атака (Просунутий) [passive]
- F* #58 Корені лісу (grantedSpellId live in learnedSpellIdsFromNodes; note redundant)
- F #59 Кривавий ритуал [attack,passive]
- F #60 Крик Банші [action]
- F #61 Кха-Белех: Кара Безодні [passive]
- F #62 Магічний захист [passive]
- F #63 Майстер темряви [passive]
- F* #64 Маркел: Поклик Аватара (grantedSpellId live in learnedSpellIdsFromNodes; note redundant)
- F #65 Мисливець (Базовий) [bonusAction]
- F #66 Мисливець (Експерт) [bonusAction]
- F #67 Мисливець (Просунутий) [bonusAction]
- F #68 Нагорода [kill]
- F #69 Натхнення [bonusAction]
- F #70 Неймовірна удача [passive]
- N #71 Обраний елементаль note only; no library spell exists (content gap + no choose-element)
- F #72 Оглушаючий удар [hit]
- F #73 Отрута природи [spellCast]
- F #74 Пекельна Земля [action]
- F #75 Пекельна сила [passive]
- F #76 Перенаправлення [bonusAction]
- F #77 Підняття мертвих (Базовий) [action]
- F #78 Підняття мертвих (Експерт) [action]
- F #79 Підняття мертвих (Просунутий) [action]
- F #80 Пірокінез [spellCast]
- F #81 Повелитель болі [passive]
- F #82 Повелитель бурі [spellCast]
- F #83 Повелитель вогню [spellCast]
- F #84 Повелитель життя [passive]
- F #85 Повелитель лісу [passive]
- F #86 Повелитель проклять [passive]
- F #87 Повелитель розуму [passive]
- F #88 Повелитель холоду [spellCast]
- F #89 Пожирач [bonusAction]
- F #90 Помста [kill]
- F #91 Послідовність [hit,passive]
- P #92 Постріл по 2 цілям modifyStat maxTargets with attackKind=ranged is a BAKED stat; collectModifiers ignores attackKind when query has none -> probably applies to melee too (verify)
- F #93 Поступ смерті [passive]
- F #94 Пошкодження броні [hit]
- F* #95 Призив Фенікса (grantedSpellId live in learnedSpellIdsFromNodes; note redundant)
- F* #96 Просунута магія Природи (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #97 Просунута магія Світла (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #98 Просунута магія Темряви (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F* #99 Просунута магія Хаосу (mastery/access is in skilltrees tree via branchLevel+spellGroup; ability note is descriptive only)
- F #100 Просунута стрільба [passive]
- F #101 Просунуте лідерство [passive]
- F #102 Просунутий захист [passive]
- F #103 Просунутий напад [passive]
- F #104 Раїлаг: Отрута Ігг-Шайла [hit]
- F #105 Рублячий удар [hit]
- F #106 Рунічна атака [hit]
- F #107 Рунна броня (Базовий) [passive]
- F #108 Рунна броня (Експерт) [passive]
- F #109 Рунна броня (Просунутий) [passive]
- F #110 Семгрун: Невловима [attack]
- F #111 Сила життя [roundStart]
- F #112 Співпереживання [moraleCheck]
- F #113 Стійкість [passive]
- F #114 Стріла сили [hit]
- F #115 Супротив [hit]
- F #116 Травмуючий постріл [hit]
- F #117 Успіх [moraleCheck]
- F #118 Хмара стріл [bonusAction]
- F #119 Шипи [hit]

## 5c. Feats (21)

- F Ability Score Improvement: ASI via choices.abilityScore
- P Alert: Initiative prof OK (formula prof); Initiative Swap missing; duplicate placeholder note ability
- F Archery: modifyStat attackBonus ranged
- N Boon of Combat Prowess: note placeholder; ASI choice OK; Peerless Aim (miss->hit) missing
- N Boon of Dimensional Travel: ASI OK; Blink Steps = teleport after Attack/Magic action: no ability teleport effect
- N Boon of Fate: ASI OK; Improve Fate = 2d4 to anyone d20 test (reaction): no d20 interrupt
- N Boon of Irresistible Offense: ASI OK; ignore-resistance flag missing; nat20 extra damage = ability score (expressible: hit+condition critical+dealDamage, choice-bound ability var missing)
- N Boon of Spell Recall: ASI OK; free-cast 25%/slot-level expressible approx (spellCast spellLevels 1-4 + chance 25 + restoreSpellSlot) but restore picks lowest slot, not same level; currently note
- N Boon of the Night Spirit: ASI OK; no lighting condition, no Invisible-on-bonus-action state tied to light
- N Boon of Truesight: ASI OK; DATA: flag sense truesight 60 exists, data is note
- F Defense: armorWorn condition
- N Grappler: ASI OK; passive advantage vs grappled-by-you (documented gap), Punch and Grab missing
- N Great Weapon Fighting: damage die floor (treat 1-2 as 3) missing
- P Inspiring Leader: ASI choice OK; Bolstering Performance = action+tempHp perRest short, uses max(wis,cha) not chosen ability; duplicate note ability
- P Magic Initiate: cantrips+L1 spell via choices(spell, grant slotOrGrant) OK; casting ability choice missing; spell-change-on-level n/a
- P Magic Initiate (Cleric): as Magic Initiate
- P Magic Initiate (Druid): as Magic Initiate
- P Magic Initiate (Wizard): as Magic Initiate
- N Savage Attacker: roll weapon damage twice (once/turn) missing
- F Skilled: choices.skill count 3
- F Two-Weapon Fighting: flag twoWeaponFighting
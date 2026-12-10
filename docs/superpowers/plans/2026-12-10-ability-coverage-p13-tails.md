# Ability coverage P13 — хвости (plan)

Spec: `docs/superpowers/specs/2026-12-10-ability-coverage-p13-tails.md` (стан, file:line, рішення). Канон і примітиви по рядках — `docs/superpowers/research/2026-12-10-p12-recount/{srd-spells-homm,grim-spells,monsters}.md`.
Worktree `../dnd-tracker-p13`, гілка `feat/ability-coverage-p13`. Sonnet-імплементери пишуть тести, але **не запускають** набір (лише `pnpm exec eslint --fix` на своїх файлах), один коміт на диспетч. Кожен диспетч оновлює `verdicts.json` для своїх рядків (FULL — запис, застереження — `reason`), джерело контенту (`scripts/srd/overrides/*` → регенерація шаблону SRD тим самим скриптом, що й у P12; Grim — `data/templates/grim-d100/spells.json` + `i18n/uk.json`), i18n en+uk для нових ключів, рядки редактора (`fields`) і `describe` для нових полів (контракт `fields-contract`). Нові поля — опційні (старі JSONB-рядки поводяться як раніше). Перед D1 — винести `SummonInlineSchema` + `SUMMON_INLINE_SIZES` з `lib/utils/spells/model/schema.ts` (498/500) в `summon-inline-schema.ts` (re-export, без зміни поведінки).

## Диспетчі

**D1 — SRD zone/upcast (A4, A1) · S+**
- `zone-upcast.ts`: `scaleLeaf` піднімає перший `NdM` і в `amount: {formula}` (рядок — як зараз). Тест: `{formula:'floor(6d12/2)'}` + 2 кроки → `floor(8d12/2)`; рядок без кубів не змінюється.
- `systems/d20/rules/ability-variables.ts`: `spell_mod: (p) => abilityModOf(p, 'spellcasting')`; i18n назви змінної в списку формул редактора. Тест: кастер з Wis 18 і `spellcastingAbility: 'wisdom'` → 4.
- conjure-celestial (`spells-riders.ts:174`): успіх `{formula:'floor(6d12/2)'}`, лікування `{formula:'4d12 + spell_mod'}`; зняти `reason`. Тест: рівень 9 → провал (8)d12, успіх floor(8d12/2), лікування +mod (перевірити, що `owner` у `fireTrigger` — кастер).
- wall-of-ice: `segment.remnant?: ZoneTrigger` (схема `CreateTerrainSchema.segment`); `spellTerrainEffects` (`zone-hazard.ts:430`) реєструє зону з `side:'all'`, `triggers.onEnter: upcastTrigger(remnant, steps)` (протягнути `castLevel`/steps як у `spellZoneHazard`); `WallSegment.remnant?: true`; `withoutSegment` (`wall-segments.ts:54`) при `remnant` пише `{kind:'hazard', label, zoneId, untilRound}`. Дані — spec A1; `reason` (лише панелі). Тести: знищений сегмент лишає hazard із `zoneId`; вхід → Con, 5d6 (+1d6/рівень), успіх — половина; другий вхід того ж раунду не спрацьовує; без `remnant` — клітинки видаляються, як зараз; кінець концентрації знімає hazard.

**D2 — SRD summon/grant/save (A3, A2, A5) · S–M**
- `summonInline`: `size` += `huge` (`GRID_SIZE huge: 3`, опція `SummonInlineEditor`, i18n), `count: {ability, per?: 1|2|3}` → `max(1, floor(mod/per))` у `baseCount` (`spell/cast/summon-inline.ts:32`).
- animate-objects (`spells-utility.ts:391,981`): три форми за spec A3, `scaling {attackBonus:'spellAttack', damage: …}`, без `multiattack`/`scaling.attacks`, `note` про один розмір на каст.
- `applyGrantAbilities` (`grant-ability.ts:84`): морозить `{spellRoll:100}` у рядок кубів касту (`${n}d${sides}`; інші P — масштаб n). reverse-gravity: `chooseOne [ceiling dealDamage {spellRoll:100} fall, open-sky note]`, грант вниз `{spellRoll:100}` fall; label вводу «висота падіння (стеля або 10)».
- `saveEnds.when` += `'sourceTurnStart'`: `waitsOutsideTurnEnd` → true; у `processTurnStart` (`enter-source-turn.ts`) кидати `rollEffectEnds` для ефектів інших учасників із `source.participantId === id` і цим `when` (через `savesOf`/d20-хук, ядро системи не називає — зробити хуком поруч з `tickSourceDots`). prismatic violet → `when:'sourceTurnStart'`, `reason` лише про промінь 8.
- Тести: Huge займає 3×3; mod 5 / per 2 → 2; mod 1 / per 3 → 1; Large slam = `2d6+3` + mod; грант reverse-gravity після касту 4 кубами наносить 4d6 при знятті концентрації; «відкрите небо» — 0 вгору; violet: кінець ходу цілі — без рятівки, початок ходу кастера — рятівка, провал → banish.

**D3 — Монстри: burst centre, moveSelf, carry (C1, C4, C5, C2, C3) · S–M**
- `BurstSchema`: `centre?: 'target'|'self'|'aim'`, `excludeTargets?: true`, `radiusFeet` min 0. `applyBursts` (`burst.ts`): центр за `centre` (`aim` — клітинка `cellPushOf`/`params.aim`; 0 фт = істоти, чий слід містить клітинку); бурсти `self`/`aim` викликати після push і `teleportSelf` (`resolve-effects.ts:257,291`; файл 448 рядків — нову гілку винести в `burst.ts`).
- `moveSelf.to` += `'aimEnd'` (`move-self.ts`): найближча вільна клітинка до кінця шаблону (`aim`).
- `zone.move.carry?: true`: при зсуві зони (`zone-move.ts`, drift у `zone-schedule.ts:117`) учасники зі станами з ключем цієї зони зсуваються на той самий вектор (`nearestStandable`; `snapshotHash` через звичайний шлях мутації).
- Дані: kraken fling (burst aim, save dex half, 4d8 + prone; `reason` прибрати), solar radiant-teleport (self + teleport 60 + burst self 10 фт 2d10), centaur (line 50 фт + `sizes.max medium` + `moveSelf aimEnd`, `reason`), djinni (`move.carry`), wight — лише `verdicts.json` FULL + `reason`.
- Тести: fling — істота у вибраній клітинці кидає Dex, поруч стоячі — ні, кинутий не отримує удар двічі; solar — шкода навколо нової позиції, сам solar і стара позиція поза бурстом; centaur — цілі на лінії ≤ Medium, кентавр на кінці лінії; whirlwind — restrained рухається з зоною, вільний — ні.

**D4 — Grim: cast variant + fury (B1, B2) · M**
- `wfrpCastVariant { bonus?: number; attribute?: AttributeEntry | AttributeEntry[]; ignore?: 'metalAp'; noDamage?: true; extra?: WfrpEffect[] (≤2) }` у `systems/wfrp/rules/ability-effects.ts` (+ рядок редактора, `describe`, `SYSTEM_EFFECT_SCHEMAS`); `SpellMagicSchema.ignore` += `'metalAp'` (`magic-schema.ts`). `spell-damage.ts`: обраний варіант з розгорнутих `chooseOne` (як `wfrpBackfire`) додає `bonus`, `ignore:'metalAp'` → `nonMetalApAt`, `noDamage` → 0; атрибут — через `applyCastAttribute`; `extra` — звичайним застосуванням ефектів. Валідатор Grim (`scripts/templates/systems/wfrp/spells.ts`, `choiceEffectOk`) пускає `wfrpCastVariant` в опції.
- Дані elemental-exhale: 6 опцій (spec B1), `reason`.
- `wfrpPassion.fury?: true`: `state-parts.ts:138` — без `withAttacksLeft` для fury; `mitigate.ts:298` — перше влучання в ближньому бою за хід `+1d10` з вибухом (новий прапорець ходу, скидання в тому ж місці, що `meleeHit`). Дані pack-frenzy: `fury: true`.
- Тести: Electricity ігнорує лише металеві AP; Smoke без шкоди + suffocate; Fire Ablaze; fury — немає вільної атаки, друге влучання того ж ходу без +1d10, 10 вибухає (фіксований rng).

**D5 — Grim: vsMark + sustain (B3, B4) · M**
- `WfrpTestRef.opponentId?` у місцях виклику `wfrpTestBonus` для атаки (`resolve-attack/setup.ts:133` — ціль), парирування/ухилу (`melee.ts:135,143`, `ranged.ts:158` — атакувальник), опору (`resist-test.ts:90` — кастер); `wfrpTestMod.vsMark?: string` — у `wfrpTestBonus` пропускати мод, якщо `countMarks(opponent, vsMark, ownerId) === 0`. Дані huntmaster-trail: spec B3.
- `zone.sustainable?: true` (ядро, `zone-schema.ts`, копія в `SpellZone`); WFRP `sustain-zone-mutation.ts` (схема Zod `{participantId, zoneId, roll?, serverRoll?}`, `requireActor`, власник зони, дія витрачається, тест Channelling через `channel.ts`), реєстрація в системних діях WFRP + `lib/api`/хук/кнопка в панелі WFRP (за зразком dispel). Успіх: `untilRound = max(untilRound, round+1)` для зони й її клітинок; провал: зняти зону (наявний шлях зняття зон). Дані cleansing-burn: `zone.sustainable: true`, `note` про Endurance.
- Тести: +1 SL лише проти позначеного ворога; без мітки — 0; sustain успіх подовжує на раунд, провал знімає зону, не власник → 403/422, без дії → відмова.

**D6 — Дрібниці рев'ю (D1–D8 зі spec) · S**
- `build-sheet.ts:236` `targets.rangedMax` + тип + рядок UI листа; `settleReturns` з `feet`; `spellFailure` defaults `{percent:25}` + refine взаємовиключності + редактор; `BATTLE_VERBAL_CAST_BLOCKED` (uk/en, файл-сусід `api-errors-*`) у `spell-mutation.ts:146` + `verbalBlocked` у `spellBookView.ts` і сіра кнопка; `breakFree` — режим кидка d20 (restrained → disadvantage) і крит; перевірка `qualities`/`minSl` у редакторі; `healed.fromSpell` + infernal tail; тест ремапу `unitId` у `chooseOne` при імпорті. Прибрати пункти зі «Відомих спрощень» у `docs/architecture/battle.md:634`.
- Тести на кожен пункт (unit; `dom` для кнопки/листа).

## Після реалізації (контролер)

1. `pnpm content:coverage --template srd-5.2|grim-d100|heroes-homm` → таблиця до/після (ціль — spec), виправити дрейф `verdicts.json`.
2. Одне фінальне рев'ю Opus → одна фікс-хвиля Sonnet → `/simplify` (1 агент).
3. Гейти послідовно: `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm test:ratchets`, повний `pnpm test:run` один раз, `pnpm lint:dirs --changed main`. Нові бюджети (OpenAPI, AI, i18n scope) — лише з «так» власника (spec, «Бюджети»).
4. Документи: `docs/architecture/{abilities,battle}.md`, `docs/STATUS.md`, епік (`2026-11-28-ability-coverage-epic.md`: P13 + закриття епіку).
5. «Так» власника → злиття в локальний main у тимчасовому worktree; `git mv` spec/plan/звітів у `docs/archive/superpowers/`.

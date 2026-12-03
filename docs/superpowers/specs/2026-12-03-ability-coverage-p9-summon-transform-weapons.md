# Покриття здібностей, частина 9 — призов, перевтілення, зброя

Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` (розділ «Частина 9», глобальні обмеження й фокус рев'ю звідти діють тут повністю). Аудит: `docs/superpowers/research/2026-11-28-content-gaps/` (`gap-srd-al.md`, `gap-srd-mz.md`, `gap-grim.md`, `verdicts.json`).

Поділ (власник 2026-12-03): **9a** — призов і перевтілення d20 (цей spec детально, окремий план, гілка `feat/ability-coverage-p9a`); **9b** — зброя + Grim (розділ «9b» нижче — напрям, деталі уточнює план 9b у наступній сесії).

## Наявне (перевикористовуємо)

| Що | Де |
|---|---|
| `summon` (бібліотечний юніт: `unitId` або `group`+`tier`, `count`) | `lib/utils/abilities/schema/effects.ts`, `registry/effects/summon.ts`, `lib/utils/battle/summon/ability-summons.ts` (`applyAbilitySummons`) |
| `unitId` у шаблонах переноситься між кампаніями | `lib/server/templates` remap-ids — окремий `unitRef` не потрібен |
| `summonInline` (ad-hoc статблок, ≤2 атаки, аура, `upcastEvery`) | `lib/utils/spells/model/schema.ts`, `battle/spell/cast/summon-inline.ts`, `battle/summon/inline-summon.ts` (`buildInlineSummon` → фейковий `UnitFromPrisma` → `createBattleParticipantFromUnit`) |
| Масштаб за рівнем кастера (`levelScaling`) | `lib/utils/units/level-scaling.ts` (`scaleSummon`) |
| Зникнення призваних | `battle/summon/dismiss.ts` (`dismissExpiredSummons`, викликається з `pipeline/post-mutation.ts`) — **лише** для `battleData.object` (`hp: null`) |
| `transform` (`unitId` / `pick{creatureType}`; окремий пул HP форми, надлишок шкоди переходить на справжні HP; відкат на 0, за тривалістю/концентрацією) | `battle/spell/cast/transform.ts`, `battle/transform/{apply-transforms,revert}.ts`, `TransformState` у `types/battle.ts` |
| `chooseOne` (опції = `NonRandomEffectSchema` ∪ `grantAbility`) | `spells/model/schema.ts`, `battle/spell/cast/state.ts` (`expandChosen`, `grantAbilitiesOf`, `optionInRange`), `ChooseOneEditor` |
| Тимчасові ефекти й зняття | `upsertTimedEffect`, `removeEffects`, `ActiveEffect` |
| Формули | `evaluateFormula` + `formulaContext` (`engine/core/flat.ts`) |
| Обв'язка spell-only виду | `SPELL_ONLY_EFFECTS`, `spells/editor/spell-only.ts` (`DEFAULTS`), `components/spells/form/effects/spell-only-editors.ts`, `registry/effects/describe-spell-only.ts`, `SPELL_ONLY_KINDS` (`cast/state.ts`), i18n `spellEffects.kinds.*` |

---

## 9a — призов і перевтілення (d20)

Усі нові поля **опційні**; старі рядки JSONB поводяться як раніше. Міграцій БД немає.

### 1. `summonInline` — статблок замість заглушки

Нові поля:
- `attacks` — ліміт `max(2)` → `max(6)`.
- `multiattack?: 1..6` — атак за одну дію (кладеться в inline-рядок юніта як `multiattack`; перевірити, що шлях `multiattackAbilities` працює для inline-юніта, інакше — явний `modifyStat attacksPerAction`).
- `abilities?: Ability[]` (≤ 6) — звичайні здібності призваного (`AbilitySchema`), йдуть у `abilities` inline-рядка. Ними виражаються режими дій (Arcane Hand: Forceful Hand — поштовх, Grasping Hand — хват/шкода), стійкості, імунітети, пасивки.
- `scaling?: { hp?, ac?, attackBonus?, damage?, attacks? }` — **рядкові формули**, результат **замінює** базове значення (`damage` — додається до кожної атаки як flat). Контекст формули: `formulaContext(caster)` + `slotLevel` (рівень касту) + `spellLevel` (базовий рівень) + `spellDc` + `spellAttack` кастера. Приклад Summon Dragon (2024): `ac: "14+slotLevel"`, `hp: "50+10*(slotLevel-5)"`, `attacks: "floor(slotLevel/2)"`, `attackBonus: "spellAttack"`, `damage: "slotLevel"`.
- Чиста функція `resolveSummonScaling(scaling, ctx) → { hp?, ac?, attackBonus?, damage?, attacks? }` у `lib/utils/battle/summon/scaling.ts`; помилка формули → поле ігнорується (лог, не падіння касту).

### 2. `summon` у заклинаннях

`summon` (базовий вид) отримує опційні `scaling` (та сама схема й функція, що в п.1; для не-заклинань `slotLevel` = 0, тобто поле ігнорується, якщо формула його не вживає) і `duration` (час життя, лише коли джерело — заклинання). `levelScaling` юніта застосовується як і раніше, потім `scaling`.

### 3. Час життя призваних — спільне поле

Нове `battleData.summonLife?: { spellId, expiresRound?, concentrationOf? }` — ставиться **всім** учасникам, призваним заклинанням (`summonInline` з HP і без, `summon` з `duration` або коли заклинання концентраційне). `dismissExpiredSummons` читає `summonLife ?? object` (старе поле `object` лишається для «об'єктів» і сумісності; нові inline-об'єкти пишуть обидва). Умови: раунд > `expiresRound` або `anchorLive(concentrationOf)` = false → `DEAD` + `dismissed`.
- Смерть кастера знімає концентрацію → покривається автоматично.
- Без концентрації й без `duration` (Animate Dead) — живуть до кінця бою (канон).
- `summon` зі здібностей (HOMM, монстри) — без змін.

### 4. `chooseOne` між варіантами призову й форм

- Схема: в `SpellEffectSchema` опції `chooseOne` = `NonRandomEffectSchema ∪ grantAbility ∪ summonInline ∪ transform` (`summon` уже в базових). Базова `chooseOne` поза заклинаннями не змінюється.
- Рушій: хелпер `chosenSpellOnly(effects, optionIndex)` у `cast/state.ts` повертає верхньорівневі spell-only ефекти + вибрану spell-only опцію; `inlineSummonRequests` і `transformRequests` читають через нього (замість `source.definition.effects`). `expandChosen` далі пропускає spell-only опції (їх обробляють follow-up читачі).
- Редактор: `ChooseOneOptionCard` дозволяє вибрати ці види (рендер через `SPELL_ONLY_EDITORS`); `describe` опції — через `describe-spell-only`.
- Закриває SUMMON_FORM_CHOICE: Conjure Animals, Animate Dead (скелет/зомбі), Giant Insect (павук/багатоніжка/оса), Conjure Elemental, Animate Objects.

### 5. `transform` — меню форм і буфер HP

Нові поля:
- `options?: string[]` (unitId, 2–12) — фіксоване меню; кастер вибирає з нього (взаємовиключне з `unitId`).
- `pick.maxCr?: number | 'casterLevel' | 'targetLevel'` — явна межа CR; якщо відсутня — поточна неявна (`cr` або `level` цілі). `pick.creatureType` стає опційним (Shapechange: будь-який тип).
- `perTarget?: true` — кожна ціль отримує окрему форму (Animal Shapes). Параметри касту: `pickedIds?: Record<targetId, unitId>` поряд із наявним `pickedId`; серверна перевірка — кожна форма проходить `formAllowed` / належить `options`.
- `hpMode?: 'pool' | 'tempHp'` (типово `pool` — як зараз). `tempHp` (SRD 2024 Polymorph/Shapechange): ціль бере статблок форми, але **лишає свої HP**, отримує `tempHp = form.maxHp`; форма спадає, коли `tempHp` = 0 (перевірка в `revertOnZero`: для `tempHp`-режиму умова — тимчасові HP вичерпано, надлишок уже пішов у HP стандартним шляхом). `TransformState.hpMode` зберігається в стані. Відкат у `tempHp`-режимі: відновлюються збережені стати, `currentHp` не чіпається (він жив своїм життям), `tempHp` = залишок або 0 (власні тимчасові HP до форми не повертаються — у 5e вони не складаються).

UI вибору форми: наявний пікер `pick` розширюється на `options` і на вибір по цілі (список цілей → форма для кожної).

### 6. `naturalWeapon` — тимчасова атака (spell-only)

`{ kind: 'naturalWeapon', attack: InlineAttack & { ability?: AbilityKey | 'spellcasting', magical?: boolean }, target: 'self' | 'targets', duration }`.
- Джерело правди — timed effect (`upsertTimedEffect`) з новим опційним `ActiveEffect.grantedAttacks?: BattleAttack[]` (`id = granted:<castId>:<n>`). Чиста функція `syncGrantedAttacks(p)` (`lib/utils/battle/participant/granted-attacks.ts`): прибирає з `battleData.attacks` усі `granted:*`, додає атаки з активних ефектів. Викликається: після застосування ефекту, після зняття ефектів (точка, через яку проходять `removeEffects`/закінчення тривалості/концентрації — план знаходить її) і після перебудови атак у `swap-gear` та `refresh-sources` (інакше зміна спорядження стирає надану атаку).
- Alter Self = `chooseOne` [`grantAbility` (плавання/дихання під водою), `naturalWeapon` (1d6 + `spellcasting`, magical)] + `note` (зовнішність).

### 7. Дані й метрика

- Джерела: `scripts/srd/overrides/spells-utility.ts`, `spells-riders.ts` (2024-варіанти): Arcane Hand, Summon Dragon, Animate Dead, Animate Objects, Conjure Animals, Conjure Elemental, Giant Insect, Polymorph, Shapechange, True Polymorph (лише істота→істота), Alter Self, Animal Shapes.
- `verdicts.json`: закриті рядки → `FULL`, `keys: []`; частково (OBJECT_TARGETING, MOVING_ZONE тощо) → лишаються `PARTIAL` з рештою ключів.
- `pnpm content:coverage --template srd-5.2` до/після → приріст у `docs/STATUS.md`.

**Поза 9a (лишаються PARTIAL):** Simulacrum (копія істоти), Planar Ally (переговори), Find Familiar / Conjure Fey (постійний компаньйон), Phantom Steed (верхова їзда), True Polymorph на об'єкти.

### Тести (9a)

- Схеми: старі `summonInline`/`transform`/`chooseOne` парсяться без змін; нові поля валідуються (межі, взаємовиключність `options`/`unitId`).
- `resolveSummonScaling`: формули Summon Dragon на рівнях 5/7/9; зламана формула ігнорується.
- Каст: inline-призов із мультиатакою й здібністю; `chooseOne` з варіантом призову створює саме вибраний; `transform perTarget` з різними формами; `hpMode: tempHp` — форма спадає при вичерпанні тимчасових HP, власні HP цілі не змінені формою.
- Час життя: призваний із HP зникає після `expiresRound` і при знятті концентрації (смерть кастера).
- `naturalWeapon`: атака з'являється й зникає разом з ефектом і переживає `swap-gear`.
- Сервер: невалідна форма/індекс опції відхиляється (400), обхід UI неможливий.

---

## 9b — зброя й Grim (напрям; деталі — план 9b)

- **`weaponOverride`** (timed, на власнику): `{ ability?: AbilityKey | 'spellcasting', die?, magical?, damageType?, attackBonus?, damageBonus?, appliesTo: 'melee' | 'ranged' | 'all', consumeOnUse? }`. Читається через `collectModifiers` (новий запит) у `attackAbilityOf` і `attackDamageParts`. Shillelagh (ability=spellcasting, die), Magic Weapon (+N за слотом, magical), True Strike (одноразово, `consumeOnUse`).
- **Grim WQ** — WFRP module-effect `wfrpWeaponQuality { qualities[], damage?, onHit? }` (рядок у `systems/wfrp/rules/ability-effect-rows.ts`), WFRP-екстрактор атак вливає якості в `attack.system`; ядро системи не називає.
- **Grim SM** — `summon` з бестіарію через `chooseOne`, `duration`/`summonLife` з 9a, стартовий стан (`startCondition`, напр. Prone); контрольний тест — оцінити в плані 9b.
- Закриває WEAPON_STAT_OVERRIDE (2), WEAPON_ENCHANT (1), Grim WQ (10), SM (8, частково).

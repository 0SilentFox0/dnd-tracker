# Покриття здібностей — Частина 10 «Поза боєм (utility)»

Епік: [план](../../../superpowers/plans/2026-11-28-ability-coverage-epic.md#частина-10--поза-боєм-utility). Прогалини: `docs/superpowers/research/2026-11-28-content-gaps/`.

## Мета й рішення власника (2026-12-04)

Закляття, таланти й риси, що діють поза боєм, мають бути виражені в рушії: їх можна скастувати з аркуша з витратою ресурсу, вони пишуть слід у журнал, а суто оповідні рядки окремо позначаються в метриці й не рахуються прогалиною.

| Питання | Рішення |
|---|---|
| Розбиття | 10a утиліта + narrative → 10b ігровий час, ефекти на аркуші, запит ДМу → 10c мапа → 10d системи й риси |
| Ігровий час | Годинник кампанії `Campaign.gameMinutes` (10b) |
| Клас narrative | Ручний вердикт `NARRATIVE` у `verdicts.json` |
| Хто кастує поза боєм | Власник персонажа і ДМ; не під час активного бою |
| Utility у бою | Каст без механік: дія, ресурс і тест касту, потім рядок у журналі бою |
| Grim поза боєм | Тест касту наявним `magic.tested.castTest` |

## Прогалини, які закриває частина

SRD-заклинання: `OOC_UTILITY` 14, `NARRATIVE_UTILITY` 7, `INFO_DETECTION` 16, `ILLUSION_INFO` 18 (частково), `TRAVEL_PLANAR` 5, `TERRAIN_WEATHER_CONTROL` 3, `REMOTE_SENSOR` 2. Grim: заклинання `NC` 68, `NARR` 10; таланти `NARR` 33, `GATE` 27, `ECON` 25. Риси SRD: `IGNORE_RESISTANCE`, `CHOICE_BOUND_ABILITY_VAR`, `RESTORE_SLOT_LOWEST_NOT_SAME_LEVEL`. HOMM5 у метриці вже без прогалин: `unlockSchool` робиться лише тоді, коли знайдеться рядок, якому він потрібен.

## Що перевикористовується

| Потреба | Наявне | Що нове |
|---|---|---|
| Режим закляття | `SpellDefinitionSchema.executionMode` (`native`/`manual`), колонка `spells.executionMode` (String, без міграції) | значення `utility` |
| Каст у бою | `castSpell` (`lib/utils/battle/spell/cast/index.ts`), `initCast`, `ruleSystemOf(rules).magic.tested`, відмова `refuseManual` | гілка `castUtility` після тесту касту |
| Перевірки маршруту | `checks.ts` і `cast-preflight.ts` блокують `manual` | без змін для `utility` |
| Учасник з персонажа | `buildCharacterParticipant` (`lib/server/characters/participant.ts`) | — |
| Ресурси поза боєм | `editResources` (`lib/utils/characters/resources/edit.ts`), `resources-handler.ts`, `assertNotInActiveBattle`, прапор `rules.outOfCombat.persistResources`, `pools.ts` | чиста `spendForCast` |
| Журнал | `CharacterLog` + `lib/constants/character-log.ts` | вид `SPELL_CAST` |
| Відпочинок | `restParty` (`rest-handler.ts`), `applyWorldRest` | 10b: просування годинника; 10d: тригер `rest` |
| Перенесення в бій | `battleDataOf` (`from-character/resources.ts`, нині `activeEffects: []`) | 10b: `sheetEffects` → `activeEffects` |
| Сповіщення | `PlayerNotification`, `notifyCharacterOwners`, канал `private-notify-<userId>` | 10b: тип для ДМа з відповіддю |
| Туман/погода/рельєф | операції `map-fog`/`map-weather`/`map-terrain` (ДМ, бойова мапа); світ — `WorldReveal`, `travelHeroes` | 10c: ефекти заклинань поверх них |
| Downtime | `systems/wfrp/rules/downtime` (`EndeavourCtx`) | 10d: `downtimeMod` |
| Доступ до заклинань | `knownSpells`, `learnedSpells` модуля, `resolveLearnedSpellsAndMastery` | 10d: `grantSpellList` |
| Метрика | `scripts/content/lib/{classify,report,load}.ts`, `verdicts.json` | вердикт `NARRATIVE`, автоклас `utility` |

## 10a — Утиліта й narrative (детально)

### Схема й редактор
- `executionMode: z.enum(['native','manual','utility']).optional()`; читання через наявний `lib/utils/spells/model/read.ts`. Старі рядки без змін.
- `assertManualActivation` не змінюється: перехід `manual → utility` не вимагає механік (utility їх не виконує).
- Форма закляття (`SpellFormBody`): перемикач стає select на три значення. Для `utility` ховаються секції цілей, resolution і ефектів, лишаються вартість, рівень, ритуал, опис.
- Книга заклинань (`SpellBookPages`, `SpellBook`, `RecommendedSpells`): `utility` показується як доступне з позначкою «поза боєм / оповідне».

### У бою
- `castSpell`: для `utility` після `initCast` і тесту касту (якщо система тестова) працює `castUtility`: витрачає дію (за `casting`) і ресурс за звичайним шляхом вартості, пропускає цілі, resolution, ефекти й концентрацію і пише в журнал бою `abilityText.log.utilityCast { caster, spell }`. Провал тесту поводиться як провал звичайного касту.
- Сервер: `checks.ts` / `cast-preflight.ts` відхиляють лише `manual`; валідація цілей для `utility` вимагає порожніх цілей.

### Поза боєм
- Маршрут `POST /api/campaigns/[id]/characters/[characterId]/cast`, тіло `{ spellId, castLevel?, ritual? }` (Zod у `lib/schemas/out-of-combat.ts`). `route.ts` тонкий, обробник — `lib/server/characters/core/utility-cast-handler.ts`.
- Доступ: власник персонажа або ДМ (`requireCampaignAccess` + власність), `assertNotInActiveBattle`.
- Закляття має бути серед доступних персонажу (те саме джерело, що й книга на аркуші) і мати `executionMode: 'utility'`, інакше 422.
- Ресурс — чиста `spendForCast(resources, spell, { castLevel, ritual }, system)` у `lib/utils/characters/resources/`. Слоти й пули читаються наявним кодом вартості закляття; кантрип безкоштовний; `ritual` без слота, якщо закляття ритуальне. Списання відбувається, лише коли `persistResources` увімкнено, інакше пишеться тільки журнал. Нестача ресурсу дає 409.
- Тестова магія: якщо `ruleSystemOf(rules).magic.tested` є, сервер будує учасника `buildCharacterParticipant` і кидає `castTest` (серверний rng); результат (SL, успіх, мискаст як текст) іде в журнал. Мискаст поза боєм лише записується, без застосування.
- `CharacterLog` вид `SPELL_CAST`, `data: { spellId, name, castLevel?, ritual?, spent?, test? }`.
- Відповідь: оновлені ресурси й запис журналу; клієнт оновлює кеш через фабрики ключів.
- Клієнт: `lib/api/characters.ts` → хук `useUtilityCast` (`lib/hooks/characters`) → кнопка «Кастувати» на сторінці закляття в `ProfileSpellBook` з вибором рівня (d20) і ритуалу. Результат показується тостом, а для Grim ще й через `RollResultView`.

### Метрика
- `Verdict` = `FULL | PARTIAL | NONE | NARRATIVE`. `NARRATIVE` дозволений як ручний вердикт для будь-якого автокласу.
- Новий автоклас `utility` (`executionMode === 'utility'`): бере ручний вердикт, без нього — UNREVIEWED.
- Звіт: окрема колонка NARRATIVE; частки FULL/PARTIAL рахуються від рядків без NARRATIVE.
- Utility-рядки, яким потрібні 10b–10d, лишаються PARTIAL зі своїми ключами.

### Дані
- SRD (`scripts/srd/overrides/spells-utility.ts`): Prestidigitation, Thaumaturgy, Druidcraft, Message, Tongues, Comprehend Languages, Speak with Animals/Plants/Dead, Purify Food and Drink, Magic Mouth тощо → `utility` + вердикт NARRATIVE або PARTIAL.
- Grim (`scripts/templates/grim-d100/`): заклинання NC → `utility`; таланти NARR → `note` (показ на аркуші) + NARRATIVE.
- `whatsNew` запис + ключі `messages/{uk,en}`. Шаблони не публікуються до кінця епіку.

### Тести
- Схема: старий рядок без `executionMode`, `utility` проходить.
- `castUtility`: витрата дії й слота, рядок журналу, відсутність ефектів; провал тесту в тестовій системі.
- `spendForCast`: кантрип, ритуал, слот, пул, нестача, `persistResources` вимкнено.
- Обробник: власник, чужий гравець (403), ДМ, активний бій (409), не utility (422).
- Класифікатор: `utility` + NARRATIVE, підрахунок звіту.
- UI: кнопка видна лише для utility і лише власнику чи ДМ.

## 10b — Ігровий час, ефекти на аркуші, запит ДМу (напрям)
- `Campaign.gameMinutes Int @default(0)`: expand-only міграція. Час просувають короткий (60) і довгий (480) відпочинок, подорож на мапі світу (тривалість переходу) і кнопка ДМа «+N». Подія Pusher оновлює клієнтів.
- `sheetEffects` персонажа: `{ spellId, name, abilityEffects, expiresAt (gameMinutes), concentration? }`. Utility-каст з `sheetDuration` (хвилини/години/дні) створює запис. На старті бою `battleDataOf` перетворює активні записи на `activeEffects` з рештою тривалості в раундах. Прострочені записи відкидаються при читанні.
- `resolution: { kind: 'dm' }` (Augury, Commune, Detect Thoughts): каст створює запит, ДМ отримує вхідне сповіщення з полем відповіді, відповідь бачить кастер. Таймаут не потрібен, бо бій це не блокує.

## 10c — Мапа (напрям)
- `revealFog { radius }` і `showTokens { tags }` на бойовій мапі — через наявні операції туману, ініційовані кастом.
- `remoteSensor` (Arcane Eye, Clairvoyance) — тимчасова точка огляду в тумані.
- Погода й рельєф із заклинання — через `applyWeather` і `map-terrain`.
- `travel { to: worldMarker }` — через `travelHeroes` на мапі світу.

## 10d — Системи й риси (напрям)
- Тригер `rest { kind: short|long }`.
- Grim: `downtimeMod { endeavour, amount }` через `EndeavourCtx`; `grantSpellList { lore }` через джерело доступних заклинань.
- Риси: `swapInitiative` (Alert), `ignoreResistance` (Irresistible Offense), змінна вибору для Magic Initiate / Inspiring Leader, відновлення найнижчого слота іншого рівня.

## Поза обсягом
- Застосування мискасту поза боєм (лише запис).
- Публікація шаблонів (раз наприкінці епіку).
- Native-закляття поза боєм (лікування тощо) — окремо, якщо знадобиться.

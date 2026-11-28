# S4-d20-modules: аудит systems/d20, dnd5e, homm + addon-модулі (main 8e5a03984)

Метод: rg/wc/git diff/`pnpm cycles` + python-скрипт для довжини функцій (евристика: top-level `function`/`const =>` до закриваючої дужки в колонці 0). Тести/tsc/eslint не запускались. Базова лінія: `2026-11-18-reaudit-slices/S4-d20.md` і `S6-addons.md`.

## Scores

| Вимір | Було | Зараз | Чому |
|---|---|---|---|
| Якість коду | 7.5 (d20) | 7.5 | `as any`/ts-ignore/eslint-disable: 0 у всіх 14 папках; `as unknown as`: 5 на ~25k LOC (d20 1, artifactsets 1, lair 1, morale 1, skilltrees 1). Мінус: 26 функцій >120 рядків (було 4 >150 у d20), `grapple.ts` 568 рядків (єдиний >500 у d20, +10 з минулого разу), нові `mastery.ts` 318, `StatsCards.tsx` 228. |
| Декомпозиція | 6.5 (S6: 6.5 модульність) | 7 | d20 більше не називає жодного addon-модуля у rules (кодеки `registerD20Ext`), ratchet `system-literals-exempt` майже порожній (3 скрипти). Мінус: UI-форми-god-components (`BackgroundForm` 238, `ClassBasicsTab` 227, `useSkillTreeEditor` 267) і доменні шматки модулів, що лишилися в ядрі. |
| Дублювання | 6.5 | 6.5 | `RestBadges` d20 vs wfrp (27 vs 29 рядків) досі паралельні; `D20_BALANCE` повторює форму skilltree-контексту. Нових великих клонів у новому коді не знайдено, але форми контенту d20 (Background/Class/Subclass) мають схожий шаблон полів. |
| Core↔systems | 8 / 6.5 (аддони) | 7 | Напрямок залежностей чистий: 0 імпортів між модулями, 0 імпортів d20 -> модуль, 0 `lib/api` усередині systems, 0 циклів (`pnpm cycles`). Але ядро все ще знає морале, offHand, лер, inspiration, дерева навичок (див. нижче), а аддони залазять у внутрішності d20 (не лише generated roots). |

## Findings

### Important
1. **Ядро знає домени аддонів (витік у типи/колонки).** За рядками у `lib|components|app|types` (без тестів): morale 42 файли/87 рядків, inspiration 37/105, offHand 27/77, lair 33/91, skillTree 27/58, artifactSet 36/82, retaliation 12/32. Конкретно: `types/battle.ts:245-246` (`morale`, `moraleCap` у `combatStats`), `types/characters.ts:87,149,308`, `lib/utils/battle/store/split-participant.ts:31,124,161-166` (колонка morale + legacy moraleCap), `lib/server/battles/store/{load,save}-battle.ts:103,63`, `lib/utils/battle/participant/from-unit.ts:279-281`, `lib/server/battles/participant/from-character.ts:647-654`. Це не `=== "morale"`, а структурне знання; без модуля morale колонки все одно живуть. Напрямок: stored-column реєстр (вже є `STORED_COLUMN`) зробити повністю керованим модулем, а `combatStats.morale` перенести в `ext.morale` слот (як зроблено для lair/inspiration). Effort L.
2. **Core називає значення системи `'5e'`.** `lib/utils/characters/classes/armor-class.ts:18` (`isClassModeHero` = `damageModel === '5e'`), `lib/utils/battle/participant/from-unit.ts:256`, `lib/server/battles/participant/from-character.ts:529` (виставляють `damageModel: '5e'`). `systems/heroscaling/rules/damage.ts:10`, `archetype.ts:8` читають ту ж літералу. Одна модель-ознака розмазана між core, d20 (`damage-model.ts:4` `isFiveE`) і модулем. Напрямок: `isFiveE`/`isClassModeHero` лишити єдиним предикатом у d20 і викликати через `ruleSystemOf`; виставлення `damageModel` перенести в participant-hook d20. Effort M.
3. **Аддони імпортують внутрішні файли d20, а не вузький публічний шов.** 14 імпортів `@/systems/d20/rules/...` у 7 модулях (`opportunity/rules/opportunity.ts:23,27` -> `attack/ability`, `reactions/reaction`; `offhand/rules/off-hand.ts:9-11` -> `attack/mastery`, `damage-model`, `state`; `deathsaves/rules/start.ts:11` -> `conditions`; `morale/rules/state.ts:6` -> `scene-state`). Модуль залежить від структури папок бази. Напрямок: `systems/d20/rules/public.ts` (state, conditions, reach, reactions, mastery helpers) і ESLint-обмеження модуль->d20 лише через нього. Effort S-M.
4. **Функції >120 рядків (26 у scope).** Найбільші: `useSkillTreeEditor` 267 (`skilltrees/hooks/useSkillTreeEditor.ts:20`), `BackgroundForm` 238 (`d20/ui/content/backgrounds/BackgroundForm.tsx:31`), `ClassBasicsTab` 227 (`:48`), `runCoreAction` 218 (`d20/rules/actions/run.ts:66`), `EditorTable` 199, `ProgressionPanel` 198, `ClassFeaturesEditor` 189, `ArtifactSetForm` 187, `resolveOpportunityAttacks` 147 (`opportunity/rules/opportunity.ts:65`), `applyCondition5e` 138 (`d20/rules/conditions/apply.ts:96`), `resolveD20Attack` 126 (`attack/resolve.ts:62`). Минулий критерій (`levelUpCore` 238) вирішено, але з'явилися нові. Напрямок: форми -> секційні підкомпоненти + `useXForm`; `runCoreAction` -> таблиця обробників; `resolveOpportunityAttacks` -> collect/resolve/apply. Effort M.
5. **Skilltrees/artifactsets: домен лишається в ядрі.** Споживачі ядра: `skill-trees|SkillTree` у 22 файлах `lib|app|components`, `artifact-sets|ArtifactSet` у 31 (`lib/api/skill-trees.ts`, `app/api/campaigns/[id]/skill-trees/route.ts`, `lib/hooks/skills/*`, `lib/server/templates/*`, `assistant/actions/content-*`). Модуль skilltrees (89 файлів/7186 LOC) має власні `api/hooks/server/ui`, тож у ядрі дубль шару. Напрямок: route + api + hooks у systems/skilltrees за `contentKinds`; ядро - лише generic kind-registry. Effort L. Баланс (`d20/server/balance.ts:19`) читає slice `'skilltrees'` літералом - base повторює ключ аддона (коментар визнає); винести ключ у спільну константу в `lib/utils/rules/systems` (S).

### Minor
6. **Порожні/тонкі шеллі.** `unitstacks` 15 LOC: `defineAddon(() => ({}))` без хуків і claims (`systems/unitstacks/index.ts:4`, коментар у `meta.ts:3` визнає marker). `dnd5e` 30 LOC і `homm` 51 LOC - чисті preset-и (коректно). `offhand` 88 LOC, `inspiration` 363, `lair` 281 - тонкі, але функціональні. unitstacks як маркер виправданий лише доки механізм у ядрі; якщо stacking залишається в core (`components/systems/install.ts`, `lib/utils/rules/systems/*`) - це знову витік, а модуль - формальність.
7. **d20 знає про inspiration у rules.** `d20/rules/sheet-roll.ts:39-53,89`, `attack/roll.ts:45`, `attack/resolve.ts:86,204`, `ui/rest/RestBadges.tsx:22` передають `inspiration` як параметр кидка; це generic "advantage source", але ім'я прив'язує до модуля inspiration. Перейменувати на `advantageGrants`/`rollBoost`, RestBadges - через слот модуля. S.
8. **`ConditionsSection.tsx:23`** хардкодить `artifactSets` / `artifact-sets` у d20 UI (`NAMED_CATEGORIES`), хоча artifactsets - окремий аддон; і сам компонент 164 рядки. Брати категорії з `contentKinds` композиції. S.
9. **Дублювання d20/wfrp UI:** `systems/d20/ui/rest/RestBadges.tsx` (27) vs `systems/wfrp/ui/RestBadges.tsx` (29) - ідентичний каркас `HudPill`+`useTranslations`; підняти в core-kit `RestPills`. S. Те саме `ResourceFields` (з минулого аудиту, не усунено).
10. **Нові файли без прямого тесту:** `d20/ui/sheet/StatsCards.tsx` (228 LOC, 0 тестів). Для rules-файлів (`mastery`, `regen-down`, `size-limit`, `resistance`, `level-up`) тести тепер є (по 1). Модулі: 101 тестовий файл у d20, 0 у dnd5e/homm (preset-и; покриті `system-contract`/matrix).
11. **Legacy-fallback як борг:** `lair/rules/state.ts:31-47` читає `battleData.lair` поряд з `ext.lair`; `split-participant.ts:161` має "drop once active-battles-report shows legacyMoraleCap 0". Потрібна дата/умова видалення і скрипт.
12. **Модульні UI тягнуть feature-компоненти ядра** (48 імпортів `@/components/<не ui|common|hud|systems>` у 36 файлах): `morale/ui/MoraleRow.tsx:5` -> `character-profile/combat/CombatRow`, `skilltrees/ui/SkillTreePanel.tsx:5` -> `character-profile/ProfileContext`, `artifactsets/ui/content/ArtifactSetCard.tsx:7` -> `artifacts/ArtifactCard`, `morale/ui/battle/MoralePanel.tsx:5` -> `battle/hud/DiceInput`. Не порушує ratchet (`system-imports-exempt` порожній), але це приватні компоненти ядра, а не kit. Підняти `CombatRow`, `DiceInput`, `ProfileContext`-доступ у core-UI kit.

### Що в порядку (перевірено)
- `rg "from '@/systems/"` у d20: 0 імпортів інших систем; жоден модуль не імпортує інший модуль; d20 не імпортує жоден аддон.
- Стан аддонів йде через `registerD20Ext` (`d20/rules/state.ts:24`, кодеки в deathsaves/inspiration/offhand; lair/retaliation через `d20StateData`), `parseState` нормалізує `ext` null-safe.
- core ext-ключі: `rg ext.(morale|deathsaves|inspiration|lair)` у `lib|components|app|types` = 0.
- Імпорти `@/lib/api` у systems поза власним `api/`: 0. Циклів: 0 SCC.
- Ratchet-и: `system-imports-exempt.json` порожній, `system-literals-exempt.json` = 3 скрипти (backfill-*).

## Top 5 fixes
1. (L) Перенести `combatStats.morale/moraleCap` та stored-column morale у `ext.morale`/реєстр колонок модуля; прибрати legacy у `split-participant.ts`.
2. (L) Skilltrees/artifactsets: перенести route/api/hooks з ядра (22/31 файл) у модулі за contentKinds.
3. (M) Єдиний предикат `isFiveE` + виставлення `damageModel` у d20 participant-hook; прибрати літерал `'5e'` з `armor-class.ts`, `from-unit.ts`, `from-character.ts`.
4. (S-M) `systems/d20/rules/public.ts` як шов для аддонів + lint-правило модуль->d20 лише через нього (14 імпортів).
5. (M) Розбити god-форми/хуки: `useSkillTreeEditor`, `BackgroundForm`, `ClassBasicsTab`, `runCoreAction`, `resolveOpportunityAttacks`.

## Measurements
- LOC (prod, без тестів) / файлів / тестових файлів: d20 11 867/142/101 (було 10 384/134); skilltrees 7 186/89/55; artifactsets 1 949/36/13; morale 1 552/39/23; deathsaves 651/13/8; heroscaling 388/11/10; inspiration 363/15/3; opportunity 319/8/6; lair 281/6/2; retaliation 248/11/4; offhand 88/4/2; unitstacks 15/2/1; homm 51/3/0; dnd5e 30/3/0.
- Дельта від 3fdfcfeed у `systems/`: 624 файли, +44 480/-2 606 (d20: 91 файл +3 456/-694; skilltrees 41 файл +507/-201; решта аддонів малі; unitstacks/lair/retaliation/dnd5e без змін).
- Файли >500 рядків у scope: 1 (`d20/rules/actions/grapple.ts` 568). >300: `level-up.ts` 344, `sustain.ts` 338, `content-contribution.ts` 319 (skilltrees), `mastery.ts` 318.
- Функції >120 рядків: 26 (d20 ~14 + UI форми, skilltrees 8, artifactsets 1, opportunity 1).
- `as unknown as`: 5; `any`/ts-ignore/eslint-disable: 0.
- Core-згадки доменів аддонів (файлів/рядків): morale 42/87, inspiration 37/105, lair 33/91, artifactSet 36/82, offHand 27/77, skillTree 27/58, retaliation 12/32, opportunity 9/17, heroScaling 7/16, deathsaves 6/13, unitStack 3/6.
- Імпорти модуль->d20 internals: 14 у 7 модулях; модуль->модуль: 0; d20->модуль: 0; `pnpm cycles`: 0 SCC.

## Не верифіковано
Покриття тестами у % (тести не запускались); runtime-поведінка відключення модуля; чи `grapple.ts` +10 рядків критичні; точна кількість функцій >120 (евристика скрипта може пропускати методи/вкладені).

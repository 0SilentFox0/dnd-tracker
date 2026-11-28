# F1: межа CORE↔SYSTEMS (main 8e5a03984, 2026-11-28)

База: `2026-11-18-reaudit-slices/F3-boundary.md` (d871500da) + §6 `2026-11-18-quality-reaudit.md` (закриття хвилі 4, 3fdfcfeed).
Метод: лише читання; сканери `scripts/shared/system-ratchet.ts` у режимі звіту, `pnpm cycles`, grep, AST-підрахунок довжин функцій. Тести, tsc, eslint не запускались.

## 1. Оцінки

| Вимір | База | Зараз | Чому |
|---|---|---|---|
| Якість коду (код межі: `systems/**`, контракт, корені, сканери) | 7.5 (wfrp/d20) | **7.5** | 0 `as any`/`@ts-ignore`, 12 `as unknown as`, 17 `as never`; але 73 з 4767 функцій >120 рядків, `resolveAttackCore` 629 рядків, 7 файлів >500 |
| Декомпозиція | 8 (маніфест/реєстр) | **7.0** | шари всередині систем тримає ESLint, lookup≠install, 0 циклів; але wfrp — моноліт 39.5k рядків без жодного модуля, а системи тягнуть 399 різних шляхів ядра без «логічного кіта» |
| Дублювання | 7 | **7.0** | 2 паралельні механізми стану модуля в d20, d20 дублює форму контексту skilltrees, `Schema.shape as never` ×6; нових same-named клонів d20↔wfrp не знайдено |
| Розділення core↔systems | 6.5 | **7.0** | імпорти 0, module-queries у ядрі 0, літерали в ядрі 0, схема 18→3 втримана; але surface стоїть (971→967), а словник баз (wfrp/d20) у ядрі не міряється взагалі й зріс |

## 2. Що закрито відносно бази (перевірено в коді)

- F3-I3: сканер бачить аддони, camelCase і аліаси (`system-ratchet.ts:71-78`, `moduleNames` `:253-262`, `fragmentHits` `:289-308`).
- F3-I4: `system-literals-exempt` 5 файлів у ядрі → 3 файли / 7 влучань, усі в `scripts/db/` (бекфіли); у `lib|components|app|types` літералів систем 0.
- F3-I5 частково: схема 18 → 3 (`BattleParticipant.morale`, `MainSkill(.Base).isEnableInSkillTree`); messages скануються в обох локалях.
- F3-I2 частково: `skill-trees`/`artifact-sets` API і сторінки пішли з ядра (`dm/system/[section]`, `SystemServer.routes`).
- F3-M1 частково: слоти контракту нейтральні (`secondaryAttack`, `rerollToken`: `types-combat.ts:349,369`).
- F3-M4: перебір масок повний (`system-module-subsets.test.ts:83-96`). F3-M5: composition-тест є в усіх 12 теках модулів і баз.
- `pnpm cycles`: 0 SCC; `system-imports-exempt.json` = `[]`; `scanImporters()` = `[]`.

## 3. Знахідки

### Critical
Немає.

### Important

**I1. Ядро пише ключі у namespace-и, якими володіють системи; жоден сканер цього не бачить.** 21 влучання у 10 файлах:
`battleD20.*` — `lib/utils/battle/attack/process/thorns.ts:57`, `lib/utils/battle/spell/cast/move-self.ts:142,153`, `lib/utils/battle/turn/effects.ts:79`, `lib/utils/battle/store/reject.ts:40`, `lib/utils/abilities/registry/effects/hp.ts:183,432,496`;
`lairLog.*` — `lib/server/battles/mutations/participants/patch-participant-mutation.ts:59-60`, `reject.ts:8`; `moraleLog.rejectFirst` — `reject.ts:20`; `inspirationLog.rollMode` — `lib/utils/battle/attack/inspiration.ts:7`; `useTranslations('retaliationLog')` — `components/battle/overlays/ActionResultCard.tsx:64`; `skillTree.placement.*` ×7 — `lib/utils/skills/progression/placement.ts:12-38`.
Наслідок: `battleD20` є пакетом `battle` лише бази d20 (`systems/d20/meta.ts` `i18n.packs`), тож у wfrp-кампанії ці шляхи (реген, max HP boost, телепорт, `cannotCast`, картка результату атаки) дадуть сирий ключ. Досяжність під wfrp у рантаймі не перевірялась.
Фікс: тексти, які пише ядро, повернути в core-namespace (`battleLog.*`) або брати `TextRef` із хука системи; у `system-ratchet.ts` додати скан «літерал `<owned-ns>.` / `useTranslations('<owned-ns>')` поза `systems/**`» (`systemNamespaces()` уже є), baseline = 21.

**I2. Словник бази wfrp живе в ядрі й нічим не обмежений (сканер знає лише токен `wfrp`).** Нове після бази:
- ресурси Fortune/Fate/Sin у core-типі й схемі: `types/characters.ts:412-414,441,472,505-506`, `lib/schemas/out-of-combat.ts:30,63,74,103-104`, `lib/server/characters/core/roll-handler.ts:27,90,145,147,207`;
- прихована перевірка системи: `lib/utils/characters/resources/edit.ts:21-37` — `opts.fateMax === undefined` розгалужує «d20 (tempHp) / wfrp (fortune, sin)», по суті `=== 'wfrp'`;
- 49 кодів помилок wfrp у `lib/constants/api-errors.ts` (рядки 55-68, 287-303, 446, 547-581: `CAREER_*`, `MOMENTUM_*`, `NO_FORTUNE`, `CORRUPTION_*`, `ADVANCE_OUT_OF_CAREER`); wfrp посилається на `API_ERRORS` із 37 файлів;
- типи журналу: `lib/constants/character-log.ts:15-21`, `lib/utils/characters/resources/describe-log.ts:121-142` (`career_set`, `corruption`);
- 497 «wfrp-подібних» ключів у core-namespace-ах `messages/en` (gameTerms 213, abilityRegistry 97, contentImport 33, errors 31) проти 1712 ключів у 24 namespace-ах систем.
Фікс: `CharacterResources` → нейтральні `pools`/`SystemData` зі слотом системи (як `sheet.systemSlot`); `resources.edit` — хук `SystemServer`; коди помилок і log-типи через `meta.vocab` (механізм `characterLogTypes` уже є в inspiration); у сканер додати `vocabTokens` бази (career, fortune, corruption, momentum, …) з baseline.

**I3. Таблиці систем у `prisma/schema/core.prisma`.** `Career`/`CareerBase` (`:829`, `:1808`, wfrp), `Background` (`:804`, d20), `Skill`/`MainSkill` (`:683`, `:899`; за `systems/skilltrees/meta.ts` `contentTables` це таблиці skilltrees, а `MODULE_MODELS` у `system-ratchet.ts:323-333` сам відносить їх до модуля). Ядро читає їх напряму: `lib/cache/reference-data.ts:208-218`, `lib/server/campaigns/campaign-refs.ts:66-68`, `lib/server/templates/bundle.ts:59,187`; `CORE_TABLES_BEFORE_MODULES` називає `classes`, `careers`, `backgrounds` (`lib/utils/rules/systems/content-tables.ts:9-18`), `CONTENT_KINDS` — статичний union із видами систем (`lib/constants/content-kinds.ts:1-15`). `scanSchemaColumns` ловить лише імена з id аддона, бази файла схеми не мають (`prisma/schema/systems/` = 2 файли).
Фікс: `prisma/schema/systems/{wfrp,d20,skilltrees}.prisma` (перенос моделі між файлами не змінює БД), `contentTables` у meta баз, `CONTENT_KINDS` генерувати з meta; `MODULE_MODELS` вивести з meta.

**I4. Surface-ratchet не знижується і приймає нові файли.** 3fdfcfeed → HEAD: code 201 файл / 971 → 203 / 967, schema 3 → 3, messages 164 → 158. За цей час додано 5 нових файлів (+24 влучання) і 2 виросли: `components/battle/dm/tools/ParticipantActions.tsx` 12, `lib/hooks/battle/useDmToolsUsage.ts` 4, `lib/utils/battle/dm-tools/usage.ts:15,43` 3, `lib/utils/battle/dm-tools/catalog.ts:25,84` 2 (новий id плитки `pLair`), `ArtifactSetBlock.tsx` 3; `ArtifactForm.tsx` 7→9, `InfoReferenceClient.tsx` 5→8. Частина — перенос (`DmParticipantRow.tsx` −18), але `pLair` у каталозі — нова назва модуля в новому core-коді. `writeSnapshots` (`system-ratchet.ts:526-556`) перезаписує baseline без перевірки росту, CI немає (`.github` відсутній), тож «лише падає» тримається на дисципліні.
Фікс: `--write` відмовляє, якщо файл новий або число виросло (прапор `--allow-growth` з причиною); плитки DM-інструментів модуля — через `SystemUi` (як `fx.badges`); pre-push з `system-surface`/`system-literals`/`cycles`.

**I5. База d20 читає контекст-ext модуля skilltrees із продубльованою формою.** `systems/d20/server/balance.ts:14-19` (`defineContextExt<{treeByRace, mainSkills, progress}>('skilltrees')`, коментар сам визнає повтор ключа і форми), читання `:28-38`; власник — `systems/skilltrees/server/participant/context.ts:19`. Зміна форми в skilltrees мовчки ламає баланс d20 (tsc не побачить). Поруч `magicMainSkillIds` у ядрі (`lib/utils/battle/balance`).
Фікс: внесок у `SystemBalance.heroPower` як список частин (`powerParts`), який додає skilltrees; база не знає ключа.

**I6. Для логіки немає публічної поверхні ядра.** Системи імпортують 399 різних шляхів ядра (d20 246, wfrp 181, skilltrees 120), з них 86 під `@/lib/utils/battle/*`: `pipeline/run-battle-mutation` 22, `store` 22, `log/lines` 17, `common/control` 14, `modes/engine` 12; а також тип із core-мутації — `systems/d20/server/battle/crit-choice-mutation.ts:5`, `systems/wfrp/server/battle/fate-reaction-mutation.ts:4` (`@/lib/server/battles/mutations/attack/attack-mutation`). Для UI кіт є (`ui-layers/zone`, exempt `[]`), для `rules/**` і `server/**` правила лише негативні (`eslint.config.mjs:186-268`).
Фікс: барелі `lib/utils/battle/kit` + `lib/server/systems/kit`, ratchet «системи імпортують лише kit», стартовий baseline = поточні 399 шляхів.

**I7. wfrp — моноліт.** 39 520 рядків / 386 файлів, жодного аддона (усі 11 мають `requires: ['d20']`); опційні механіки (психологія, корупція, простій, редакція `canon5e`) — прапорці всередині бази. Контракт «модуль на не-d20 базі» перевіряє лише фікстура `d6pool-plus`. Найбільші вузли: `systems/wfrp/rules/combat/resolve-attack.ts` 1435 рядків (`resolveAttackCore:807` 629, `meleeOnce:1223` 159), `server/downtime-handler.ts` 629 (було 542), `rules/traits/passions.ts` 562.
Фікс: виділити `wfrp-psychology` і `wfrp-downtime` як перші аддони (`PARTICIPANT_STATE.extend` уже є); `resolveAttackCore` розбити на кроки (ціль → тест → opposed → якості → шкода).

### Minor

- **M1.** Два механізми стану модуля в d20: `registerD20Ext` + `declare module` у плоский `D20ParticipantState` (`systems/{offhand,inspiration}/rules/ext-codec.ts`, `deathsaves/rules/state.ts:34`) проти `D20_STATE.extend` (`lair/rules/state.ts:29`, `retaliation/rules/state.ts:9`, `morale/rules/state.ts:19`). Перший тримається на side-effect-імпорті й зливає поля `Object.assign` (`d20/rules/state.ts:34-37`) без перевірки колізій; хелпер `flag` продубльовано. Чужих читачів полів немає (0). Фікс: лишити `extend`.
- **M2.** `systems/unitstacks/index.ts` = `defineAddon(() => ({}))`; `claims` прибрано, але модуль нічого не вмикає (стеки завжди в ядрі). Фікс: прибрати з пресету `homm` або перенести гейт стеків у модуль.
- **M3.** `systems/wfrp/rules/rules-preset.ts:33-39` називає секції d20-аддонів (`morale`, `deathSaves`, `outOfCombat.inspiration`) з `enabled: false`, хоча ці модулі на wfrp не ставляться.
- **M4.** d20-назви в ядрі: теки `lib/utils/battle/{d20-rider,death-saves,proficiency,weapon-mastery,concentration,saves}` (сумарно ~445 рядків, імпортує лише d20); параметр `d20Roll` в ядрі (161 згадка), при цьому `lib/schemas/battles.ts:438` дозволяє `max(100)` — назва не відповідає змісту. Фікс: `checkRoll`; теки перенести в `systems/d20/rules`.
- **M5.** Приховані розрізнювачі системи: `hpTerm: 'hp' | 'wounds'` у контракті (`lib/utils/rules/systems/types.ts:82`) і гілки в `components/characters/list/DmCharacterCard.tsx:63,203`, `components/battle/hud/HpFigure.tsx:9-20`, `ParticipantRow.tsx:32`; `result.kind === 'percentile'` (`roll-handler.ts:27`, `types/characters.ts:449-461`). Фікс: `progression.hpLabel: TextRef`, результат кидка як слот.
- **M6.** Форми й дефолти секцій, якими володіє d20, лежать у ядрі: `lib/utils/rules/defaults.ts:5-37` (`critOn: 20`, `saveDcBase: 8`, `exhaustion: '2014'`, `longRestHitDice`, `attunementLimit`), `section-shapes.ts:26-96`; статична копія `MECHANIC_REGISTRY` називає `morale`, `heroScaling`, `deathSaves`, `advancement`, `tables`, `edition` (`lib/utils/rules/registry.ts:16-36`).
- **M7.** Парсери слотів — «`isRecord` → каст» без перевірки форми: `systems/wfrp/rules/slots.ts:88,93,105,109`, `systems/morale/rules/state.ts:16`, `systems/lair/rules/state.ts:32`.
- **M8.** Тонкі оболонки видів систем у ядрі: `app/campaigns/[id]/dm/{classes,backgrounds,main-skills,skills}` 18 файлів / 519 рядків, `lib/api/{classes,backgrounds,main-skills,skills}.ts` 117, `types/{classes,backgrounds,main-skills,skills,skill-tree}.ts` 238, `app/api/campaigns/[id]/{classes,backgrounds,careers}` 6 файлів.
- **M9.** Імена контракту ще модульні: `OffHandRules`, `InspirationRules`, хук `lair` (`types-combat.ts:203,219-227,256`), `storedInspiration` (`lib/utils/rules/reroll-token-on.ts:13`), `useBattleRules().lair`.
- **M10.** `as never` на формах Zod ×6 в `rules/sections.ts` (morale:32, deathsaves:30, heroscaling:59, wfrp:27,35,44) — `itemsFromShape` варто типізувати один раз.
- **M11.** `docs/architecture/rule-systems.md` (розділ Ratchet) застарів: «literals 5 файлів / 5», «messages/en».
- **M12.** Аддони ходять у глибокі шляхи бази (`@/systems/d20/rules/state`, `rules/dice/roll-d20`, `rules/saves/roll-save`) — 15 імпортів у 7 аддонах; публічного `systems/d20/kit` немає.

## 4. Топ-5 виправлень

| # | Що | Обсяг |
|---|---|---|
| 1 | Скан namespace-ів систем + повернення 21 ключа в core-namespace або в хуки (I1) | S |
| 2 | `--write` без росту + pre-push гейт (surface, literals, cycles) (I4) | S |
| 3 | Fortune/Fate/Sin, 49 кодів помилок і log-типи wfrp із ядра в слот/`vocab`; `vocabTokens` бази в сканері (I2) | L |
| 4 | Файли схеми баз і skilltrees, `CONTENT_KINDS`/`MODULE_MODELS` з meta (I3) | M |
| 5 | `powerParts` замість читання ext skilltrees у d20 (I5) + логічний kit із baseline 399 (I6) | M |

Далі за чергою: перші wfrp-аддони й розбиття `resolveAttackCore` (I7, L).

## 5. Виміри

**Системи (рядки без тестів / тест-файлів):** wfrp 39 520 / 274; d20 11 867 / 101; skilltrees 7 186 / 55; artifactsets 1 949 / 13; morale 1 552 / 23; deathsaves 651 / 8; heroscaling 388 / 10; inspiration 363 / 3; opportunity 319 / 6; lair 281 / 2; retaliation 248 / 4; offhand 88 / 2; homm 51 / 0; dnd5e 30 / 0; unitstacks 15 / 1. `git diff --shortstat 3fdfcfeed HEAD -- systems`: 624 файли, +44 480 / −2 606.

**Сканери (HEAD, звіт без запису):**

| Лічильник | 3fdfcfeed | HEAD |
|---|---|---|
| `scanImporters` | 0 | 0 |
| literals (файлів / влучань) | 3 / 7 | 3 / 7 (усі `scripts/db`) |
| module-queries | не міряв | 4 файли / 11 (бекфіли `scripts/db`); ядро 0 |
| surface code | 201 / 971 | 203 / 967 |
| surface schema | 3 | 3 |
| surface messages | 164 | 158 |
| `scanModuleSchemaFiles` | 0 | 0 |
| цикли (`pnpm cycles`) | 0 | 0 SCC |

Surface за зонами (HEAD): `lib/utils` 187, `scripts/db` 162, `scripts/sim` 139, `lib/server` 105, `lib/constants` 61, `scripts/import` 48, `lib/hooks` 43, `components/battle` 39, `app/campaigns` 28, `components/artifacts` 23. Найбільші файли ядра: `lib/constants/api-errors.ts` 40, `lib/utils/battle/attack-phase/request.ts` 18, `lib/utils/battle/flows/attack-flow.ts` 13, `ParticipantActions.tsx` 12.

**Чого сканери не бачать (grep, верхня межа, з коментарями):** ключі namespace-ів систем у ядрі 21 / 10 файлів; «wfrp-слова» (career, fortune, corruption, channell, percentile, wounds, d100) 227 / 74 файли; `d20` поза лапками 161; spellSlot 341 / 71; legendary 429 / 71; attun 200 / 34; proficiency 171 / 51; concentration 170 / 48; armorClass/AC 174 / 81.

**Імпорти систем у ядро (без тестів):** різних шляхів 399; `@/lib/utils/battle` 351 імпорт (86 шляхів), `@/lib/utils/rules` 252, `@/lib/utils/abilities` 171, `@/lib/utils/common` 146, `@/types/battle` 118, `@/lib/server/characters` 72. Імпорти між системами: лише аддон → d20 (deathsaves 2, inspiration 3, lair 2, morale 1, offhand 4, opportunity 2, retaliation 1); відносних виходів із теки 0.

**Розмір і типи (`systems/**` + контракт + корені, без тестів):** 4767 функцій, 73 довші за 120 рядків (wfrp 46, d20 14, skilltrees 9, artifactsets 1, opportunity 1, scripts 2). Топ: `resolveAttackCore` 629, `useWfrpDraftForm` 352 (`systems/wfrp/hooks/useWfrpDraftForm.ts:55`), `SpeciesProfileEditor` 299, `wfrpCastTest` 295 (`rules/magic/cast-test.ts:115`), `MomentumPanel` 287, `useSkillTreeEditor` 267, `mitigateWfrpDamage` 257, `planPeriod` 246, `runCoreAction` 218 (`systems/d20/rules/actions/run.ts:66`).
Файли >500: `wfrp/rules/combat/resolve-attack.ts` 1435, `wfrp/server/downtime-handler.ts` 629, `scripts/shared/systems-index.ts` 575, `d20/rules/actions/grapple.ts` 568, `scripts/shared/system-ratchet.ts` 566, `scripts/templates/systems/wfrp/units.ts` 564, `wfrp/rules/traits/passions.ts` 562. Файлів >350 у `systems/`: 12.
Касти: `as any` 0, `@ts-ignore`/`@ts-expect-error` 0, `as unknown as` 12, `as never` 17, `eslint-disable` 3 (усі `react-hooks/exhaustive-deps`).

**Контракт:** `lib/utils/rules/systems/*.ts` 3406 рядків (`types-combat.ts` 448, `types-magic.ts` 337, `catalog.ts` 322, `compose.ts` 285); `components/systems/types.ts` 337; `lib/server/systems/types.ts` 302. Викликів `ruleSystemOf|systemServerOf|systemUiOf` у ядрі 251. Тестів межі в `lib/__tests__`: 21 файл.

## 6. Не перевірено

- Чи зелені ratchet-тести на HEAD (не запускались; сканери у звітному режимі збігаються з baseline-файлами без дрейфу).
- Досяжність шляхів I1 у wfrp-кампанії в рантаймі та поведінка `next-intl` при незавантаженому namespace.
- Реальне вимкнення модулів у браузері; повнота `system-install-entries`.
- grep-лічильники «слів» включають коментарі й нейтральні вживання, це верхня межа; оцінки баз і цього зрізу виставляли різні проходи, тож порівняння наближене.

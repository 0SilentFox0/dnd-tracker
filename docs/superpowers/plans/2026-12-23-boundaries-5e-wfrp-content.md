# План: межі 5e, wfrp на модулі, вміст у шаблони (хвиля 6)

Спека: [2026-12-23-boundaries-5e-wfrp-content.md](../specs/2026-12-23-boundaries-5e-wfrp-content.md) (далі «С» + номер розділу). Рішення й типи — там, тут порядок, межі файлів, тести.

## Правила

- **Старт** — коли в гілці є коміт «audit waves 3-4 closed» і закрито хвилю 5. Та сама гілка `fix/audit-wave-0` у worktree `dnd-tracker-audit-w0`: нової гілки, злиття в `main` і push немає. Якщо локальний `main` зрушив, його вливають у гілку між частинами.
- Завдання = один агент. Стовпець «||» каже, з чим можна паралельно; файли таких завдань не перетинаються. Одночасно ≤ 3 агенти.
- Перенос — `git mv` окремим комітом, правки поведінки окремим. Старих шляхів-дублерів не лишаємо.
- Кожне завдання зменшує ratchet-и своїх файлів у тому ж коміті (`--write` без `--allow-growth`).
- Тексти помилок і ключі i18n переїжджають разом із кодом, старі ключі журналу — через `i18n.legacyKeys`.
- Агент не запускає повний набір тестів. У завданні: `pnpm test:related <файли>`, `eslint --fix <файли>`.

**Перевірка частини (П)**, один агент після останнього завдання:

```bash
NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit
pnpm lint:dirs --changed <коміт перед частиною> && pnpm cycles && pnpm test:ratchets
pnpm systems:index && git diff --exit-code        # корені згенеровано
pnpm test:changed <коміт перед частиною>
pnpm battle-sweep …                               # srd-5.2, heroes-homm, grim-d100, той самий seed, порівняння з еталоном
```

Міграції даних перевіряються на тимчасовій БД у контейнері `dnd-tracker-db-1` (порт 54322, ім'я `w6_<завдання>`, `DATABASE_URL` і `DIRECT_URL` явно в команді): `migrate deploy` → фікстури → dry-run → `--apply` → повторний запуск дає 0 змін → `--revert` повертає байти → drop. Повний `test:run`, живий прогін (сценарії записано в кінці кожної частини) і одне рев'ю Opus — один раз, наприкінці хвилі. Важкі команди йдуть через `heavy.sh`; виконавці — Opus.

## Обсяг

| Частина | Файлів | Рядків | Завдань |
|---|---|---|---|
| 1. Стан модулів і склад | ~30 змінених | ~700 нових/змінених | 4 |
| 2. wfrp | 566 у системі, ~275 переїжджає | ~26,8 тис. переїжджає | 9 |
| 3. Герой 5e | ~125 переїжджає, ~200 імпортерів | ~10 тис. переїжджає | 8 |
| 4. Компендіум, мораль, решта | ~100 переїжджає, ~90 змінених | ~11 тис. переїжджає | 7 |
| 5. Вміст | 26 + 16 видаляється, 61 читач, 17 демо | −17,7 тис. / +3 тис. | 5 |

Разом 33 завдання, 5 перевірок частин, одне рев'ю наприкінці.

---

## Що лишила хвиля 5

- Лічильники: `system-ratchet.ts --summary` (d20 2 235 у 352 файлах, wfrp 167 у 56), `ratchets/known-5e-leaks.json` — 127 місць, де ядро нав'язує 5e тестовій базі `d6pool` (файл:рядок — `5a-guards.md`, розд. 4). Обидва лише зменшуються, кожне завдання прибирає свої записи в тому ж коміті.
- Хто що прибирає з `known-5e-leaks`: 3.3 — `participant` (крім моралі); 3.4 — `heroRow`, `heroDefaults`, `rest` (слоти героя без магії, ініціатива 10, `restParty` приймає відпочинок при `rest.kinds: false`); 3.5 — `sheet`, `ui` (рядок виснаження у `CombatTab`), `progression`; 3.2 — `contract` (`stat-columns`, `doubleDice`, `levels`); 4.3 — `combatStats.morale`, `characteristics.ext.morale` юніта; 4.4 — `attackBody` (`offHand`, `cunningStrike`, `useInspiration`); 4.7 — легендарні поля `unitRow`. Решта `unitRow` (CR, XP, статблок) — 3.2 або явний залишок у звіті.
- Колонки `core.prisma` у списку — форма сховища, вони лишаються (С5); приймання: порожньо для класів, слотів, виборів і компендіуму, решта — перелік із поясненням.
- «Словник d20» не рахує `spellcasting` (383), `saving throw` (100), `hit dice/die` (114): у звіті хвилі наводити їх окремо.
- `feat` не оголошено в `contentTables` d20: вирішити в 3.7.

---

## Частина 1. Стан модулів, публічна поверхня, склад

| Завдання | Файли | Залежить | \|\| |
|---|---|---|---|
| 1.1 `defineModuleExt` | `lib/utils/rules/systems/{slot,module-ext}.ts` + тести | — | 1.4 |
| 1.2 d20 на новий механізм | `systems/{d20,deathsaves,offhand,inspiration,morale,retaliation,lair}/**` | 1.1 | 1.3 |
| 1.3 wfrp: база зберігає чуже, `public.ts` | `systems/wfrp/rules/{state,slots}.ts`, `systems/wfrp/{rules,server,ui,hooks}/public.ts`, `eslint.config.mjs`, `scripts/shared/system-requires.mjs` | 1.1 | 1.2 |
| 1.4 Склад: `builtin`, `-id`, `fixed`, зниклі id | `lib/utils/rules/systems/{catalog,meta,initial-rules…}.ts`, `lib/utils/rules/schema.ts`, `lib/server/campaigns/modules.ts`, `components/systems/install.ts`, `components/rules/system/**`, `scripts/db/rule-modules-report.ts` | — | 1.1 |

**1.1.** Сигнатури — С3.1. `SlotCodec.extend` делегує в `defineModuleExt`. Тести:
- запис модуля A не чіпає `ext.B`, базові поля й плоскі поля B;
- `legacy` читається, коли `ext` порожній; після запису плоске поле зникло, значення в `ext`;
- `write(undefined, undefined)` не створює слот; слот чужого ключа не змінюється.

**1.2.** Кожен модуль: `const X = participantExt(defineModuleExt(D20_STATE, '<module>', …))`, геттери модуля читають через `X.of(p)`. `cap.ts` моралі читає `ext` лише кодеком (`redactMoraleSlot`, `hasMoraleExt`), гілка `legacyCapShape` лишається. Видаляються `registerD20Ext`, `D20ParticipantState`, `d20StateData`; `upgradeD20State` розпадається на `participant.upgradeState` модулів. `ext-keys-unique` перевіряє ключі за викликами `defineModuleExt`.
Тести: наявні тести станів без змін очікувань; `homm5-legacy-state.test.ts` зелений; `planD20ExtState` дає ті самі рядки, що до переносу (snapshot на фікстурі).

**1.3.** Спершу фікстури `participants-flat.json` і `characteristics.json` (С3.4), згенеровані сьогоднішнім кодом. `wfrpStateData` пише `{ ...невідомі ключі prev, ...свої }`. ESLint: `SYSTEM_SELF_PATTERNS` будує заборону для кожної бази з `requires`: `^@/systems/<base>(?!/(rules|server|ui|hooks)/public$)`; для d20 список лишається `rules/public`.
Тести: стан із невідомим ключем `zzz` переживає `withWfrpState`; round-trip усіх полів фікстури; ESLint-тест на фіктивний аддон wfrp.

**1.4.** Поведінка — таблиця С3.3. `withModule` пише заперечення лише для `builtin`; `moduleToggles` не показує `fixed`; PATCH приймає `/^-?[a-z0-9]+$/` і відхиляє `-` для не-`builtin` і `fixed` (`compositionApiIssues`). `unitstacks` видаляється тут: тека, рядок у пресеті homm, тексти `gameTerms.module.unitstacks`; id іде в `RETIRED_MODULES`.
Тести на `stored-systems.json`: кожна форма × `composition`, `parseRules`, `unknownIds`, `initialRules`, `moduleChange`, `systemSelectionOfCampaign`; поки `builtin` немає в жодному meta, результат збігається з сьогоднішнім; фіктивна meta з `builtin` перевіряє нову гілку.

**Сценарії живого прогону, частина 1:** бій HOMM з мораллю, відсіччю, натхненням і відкотом ходу; сторінка правил: увімкнути й вимкнути модуль.

---

## Частина 2. wfrp

Порядок задають залежності: 2.1 → 2.2 → (2.3 || 2.4 || 2.6) → 2.5 → 2.7 → 2.8 → 2.9.

| Завдання | Рядків | Залежить | \|\| |
|---|---|---|---|
| 2.1 Еталони й переклад файлів по групах | ~1,5 тис. переставлено | 1.3 | — |
| 2.2 Збірка з частин у межах wfrp, гачки | ~1,6 тис. змінено | 2.1 | — |
| 2.3 `wfrpdowntime` (пілот) | 4,0 тис. | 2.2 | 2.4, 2.6 |
| 2.4 `wfrpcorruption` | 2,1 тис. | 2.2 | 2.3, 2.6 |
| 2.5 `wfrpcareers` | 5,5 тис. | 2.3 | — |
| 2.6 `wfrppsychology` | 2,1 тис. | 2.2 | 2.3, 2.4 |
| 2.7 `wfrpcreation` | 5,3 тис. | 2.5, етап 4 квізу | 2.8 |
| 2.8 `wfrpmagic` | 7,7 тис. | 2.4, 2.5, 2.6 | 2.7 |
| 2.9 Документи й залишки | — | усе | — |

**2.1. Еталони.** До переносу зафіксувати: лист героя grim (5 рас × кар'єра з псуванням, downtime, магією) — `sheetBlock` і маси атак; учасника бою; `battle-sweep` grim зі сталим seed; тексти журналу. Потім розкласти файли, що лежать не у своїй групі:
- у базу: `psych-test.ts` → `percentile/`; з magic: `condition-rules`, `resist-test`, `disarm-marker`, `crit-reaction`, `targetable`; `downtime/status.ts` (`STATUS_COIN`, `CoinAmount`) → `careers`; `loadTalentFeats` → `server/talents.ts`; `useArtifactStatsDraft` → equipment;
- у creation: `useWfrpCanonPicks`, `profile-refs`; у downtime: `useDowntime`;
- momentum → `rules/combat/momentum/` з одним `index.ts` (С4.1).
Поведінка й еталони без змін.

**2.2. Збірка.** `WFRP_MODULE = composeParts(WFRP_BASE, WFRP_GROUPS)`, де група — `defineAddon({ id, part })` ще в теці `systems/wfrp`. Так само для `server`, `ui`, `hooks`. Файли: `systems/wfrp/{index,server/index,ui/index,hooks/index}.ts`, `server/{routes,battle-routes}.ts`, `server/operations/index.ts`, нові `rules/extensions.ts`, `rules/groups/<група>.ts`; у ядрі `types.ts` (`SystemExtensions`), `lib/server/systems/compose.ts` (`drafts`: один власник замість «лише база»).
Гачки `WfrpExtensions` (С4.2) вводяться тут, і всі 79 імпортів «база → група» зникають. Тест `systems/wfrp/__tests__/group-boundaries.test.ts` рахує імпорти «база → група» і вимагає 0; після 2.8 його заміняє ESLint.
Тести: еталони 2.1; два власники `drafts` — помилка збірки; порядок списків збігається з `requires`.

**2.3–2.8. Винесення модуля.** Однаковий рецепт:

1. `git mv` групи в `systems/<id>/{rules,server,ui,hooks,api,constants,__tests__}`; `meta.ts` з `kind: 'addon'`, `builtin: true`, `toggle` за рішенням власника, `requires`, `i18n`, `whatsNew`, `characterLogTypes`, `contentKinds`; `pnpm systems:index`.
2. Стан бою: `participantExt(defineModuleExt(PARTICIPANT_STATE, '<id>', { parse, legacy }))`; поля зникають з `WfrpParticipantState`; `upgradeState` і `legacyShapes`.
3. Код читає базу лише через `public.ts`; чого бракує — додати туди.
4. `gameTerms.module.<id>` у `uk` і `en`.

Межі файлів: лише власна тека, `systems/wfrp/rules/groups/<група>.ts` (видаляється), свої рядки `systems/wfrp/meta.ts`, свої `messages/*/<ns>.json`. Спільні `systems/wfrp/meta.ts`, `public.ts` і згенеровані корені при паралельній роботі зводить агент, що зливає другим (`systems:index` ще раз).

Тести кожного модуля:

| Тест | Що перевіряє |
|---|---|
| еталони 2.1 | лист, учасник, `battle-sweep`, журнал без змін |
| `participants-flat.json` | старий плоский стан читається; після ходу лежить в `ext.<id>`; решта полів ціла |
| `{key:'wfrp'}` і `modules: []` | модуль увімкнений |
| `-<id>` | вкладки, маршрути (404), операції, kind-и закриті; дані в JSON лишились; увімкнення повертає все |
| `system-composition-matrix`, `system-module-subsets`, `module-disable`, `system-install-entries`, `client-entry-imports` | нові id у матриці |

Особливе:
- **2.3 downtime:** кар'єри ще в базі, тож `requires: ['wfrp']`, а потрібне з них іде через `public.ts`; `wfrpcareers` у `requires` додає 2.5. `purchaseKinds` для тренувань; `DowntimeState` читає `characteristicReaders`; прапорець `downtime: true` ставить модуль. Після злиття — коротка нотатка, що в рецепті змінилось.
- **2.4 corruption:** `foldCharacteristics` замість `foldCorruption` у `derive`, `sheet-block`, `participant`, `extract-attacks`, `burden`; ефекти таблиць `MUTATION_EFFECT_LIMITS` через реєстр ефектів таблиці. Тест: герой з мутацією й без модуля має чисті характеристики, з модулем — змінені.
- **2.5 careers:** секція `advancement` змінює власника, шлях у JSON той самий; `reconcile`/`privacy` через читача `career`; kind `careers` і `dmSections`; `contentTables` порядок 4; модель `Career` → `prisma/schema/systems/wfrpcareers.prisma`, `prisma migrate diff` порожній, `gen-base-models` дає той самий результат.
- **2.6 psychology:** ходові гачки через `turn.*`; `momentumBlocked`; нові ключі `wfrpPsychology` + `legacyKeys` зі старих `battleWfrp.*`.
- **2.7 creation:** починати після етапу 4 квізу; забирає `creationQuiz` wfrp, `drafts.planDraft`, `RaceProfileEditor`, маршрути профілів. Тест: чернетка, створена до розрізу, відкривається й затверджується.
- **2.8 magic:** claim `magic`, прапорець `spells`, `ammo` і `resourcePools` не чіпати; база підключає `noMagic`; `AILMENTS_MAX`, `pending` лишаються в базі. Тест: кампанія з `-wfrpmagic` не має вкладки магії й проходить бій; зі старим `channelledSl` хід завершується.

**2.9.** Правило `system-contract`: у теці бази немає імпортів `@/systems/wfrp*`. Оновити `docs/architecture/rule-systems.md`, список модулів, запис `whatsNew` лише якщо з'явились перемикачі. Видалити `group-boundaries.test.ts`.

**Сценарії живого прогону, частина 2** (свіжа кампанія grim): створення героя гравцем, просування, downtime, мутація, бій зі страхом, люттю, каналізацією й розсіюванням, кінець бою. Окремо: кампанія зі збереженим `modules: []` і активним боєм, створеним до розрізу.

---

## Частина 3. Герой 5e в `systems/d20`

| Завдання | Файли | Залежить | \|\| |
|---|---|---|---|
| 3.1 Еталони й контракт `heroBuild` | `lib/utils/rules/systems/{types,types-hero}.ts`, `lib/server/systems/types.ts`, `components/systems/types.ts`, `systems/d20/{index,server/index,ui/index}.ts` | част. 1 | 3.2 |
| 3.2 Таблиці: критичні, CR, виснаження, зброя, навички, школи | `lib/constants/{critical-effects,save-critical-effects,challenge,exhaustion,weapon-mastery,skills,spells}.ts`, `lib/utils/battle/crit-choice/catalog.ts`, їхні імпортери поза зоною квізу | — | 3.1 |
| 3.3 Бій: учасник із `heroBuild` | `lib/server/battles/participant/**`, `lib/utils/battle/participant/{load-classes,character-spell-grants}.ts`, `lib/utils/abilities/{class-columns,build/collect}.ts` | 3.1 | 3.4, 3.5 |
| 3.4 Сервер героя | `lib/server/characters/{apply-classes,choices,core,operations,kit}/**`, `app/api/campaigns/[id]/characters/**` | 3.1 | 3.3, 3.5 |
| 3.5 UI профілю | `components/character-profile/{path,level-up,tabs,profile-editor}/**`, `components/{races,feats,choices}/**`, `components/characters/{basic,list}/**` | 3.1 | 3.3, 3.4 |
| 3.6 Вибори: механізм окремо від джерел | `lib/utils/characters/choices/**`, `lib/schemas/choices.ts`, `types/choices.ts` | 3.3–3.5 | 3.7 |
| 3.7 Перенос класів і слотів, що не чіпає квіз | `lib/hooks/classes`, `lib/utils/{classes,backgrounds}`, `lib/schemas/{classes,backgrounds}.ts`, сторінка `dm/classes`, `lib/server/content/**` (рядки класів) | 3.3–3.5 | 3.6 |
| 3.8 **Зона квізу** і решта `git mv` | `components/quiz/**`, `components/characters/{quiz,player-draft}/**`, `lib/hooks/characters/**`, `lib/utils/characters/{quiz,classes,level-up}/**`, `lib/utils/spells/{spell-slots,class-slots}.ts`, `components/common/shell/StepIndicator.tsx` | усе, етап 4 квізу | — |

**3.1.** Типи — С5.1. d20 реалізує `heroBuild`, поки що викликаючи функції ядра (ESLint дозволяє d20 → ядро), тож поведінка та сама. Еталон `hero-build.json` × (`saves`, `slots`, `pools`, `abilityGroups`, `spellGrants`, броня, HP) для семи героїв С3.4. `d6pool` не має `heroBuild`: створення, лист, бій і відпочинок проходять.

**3.2.** `combat.critCatalog?(rules): { effects(source, kind): readonly CriticalEffect[] }`; без нього випадкового ефекту немає. `sheet.skills` дає список навичок замість `DND_SKILLS` (54 імпортери: ті, що справді d20, переходять у d20; решта питає систему). Id критів і ключі навичок не змінюються. Сюди ж таблиці бюджету бою (`THRESHOLDS_2014`, `BUDGET_2024`, `ENCOUNTER_MULTIPLIERS` у `lib/constants/experience.ts`, читач `lib/utils/battle/balance/xp-budget.ts`): слот `progression.encounterBudget?`, без нього картка бюджету не показується.
Тести: `save-battle-crit`, вимкнені ефекти `disabledSuccess/Fail` зі старих правил діють; `d6pool` без каталогу.

**3.3.** `createBattleParticipantFromCharacter` бере `HeroBuild` замість прямих викликів `classSaves`, `classSpellSlots`, `choiceSelections`, `applyClassArmor`. `from-character-spell-slots.ts` іде в d20.
Тести: еталон 3.1 через учасника; HOMM-герой зі `spellSlotProgression` раси; `snapshotHash` тих самих героїв не змінився.

**3.4.** `onCreate`/`onPatch` (`SystemHeroServer`) замість `deriveCharacterDefaults`, `applyClasses`, `applyLevelGain`, `resolveCharacterChoices` в операціях. `SystemServer.guardKnownSpells` і `characteristics.beforeWrite` лишаються.
Тести: створення, зміна рівня, зміна класу, вибори, рев'ю чернетки, стеш; `character-create-slots`, `character-patch-level-api`; база без `hero` ігнорує `classes` у тілі.

**3.5.** `SystemUi.hero.*`; `ProfileEditor`, `SheetHeaderSlots`, `MagicTab`, `SkillsTab` рендерять слот. `components/choices` і `character-profile/{path,level-up}` → `systems/d20/ui/hero`. `CharacterClassesField`, `RaceEditFormSpellSlots` і вкладка виборів раси — через `hero.ClassField`, `hero.RaceFormTabs`. Те, що ще імпортує зона квізу (4 файли з `components/choices`), лишається на місці до 3.8 і позначене в плані злиття.
Тести: наявні тести профілю; `client-entry-imports`; бюджети маршрутів.

**3.6.** `forEachChoiceOwner` перетворюється на `walkOwners(owners, visit)`; власників дає `heroBuild.choiceOwners`. `maxSlotLevelFor`, `countFeats(classMode)`, `plan`, `selections`, `wizard`, `class-*`, `kit`, `ability`, `bound-ability` → `systems/d20/rules/choices`. `PlanInput` не змінюється.
Тести: `choicesStateOf`/`keepStoredPicks` на старих рядках (`race:`/`background:` у `legacyPath`); `d6pool-alt` з одним власником «вид».

**3.7.** Чистий перенос. `prisma migrate diff` порожній (схему `GameClass` уже перенесла хвиля 5).

**3.8.** Виконує один агент, коли сесія квізу закінчила етап 4, її роботу злито в локальний `main`, а `main` влито сюди. Кроки: перевести зону на слоти → `git mv` решти → `QuizStepper` як варіант `StepIndicator` → `buildPlayerQuiz(caps)` і `HeroPreview.scores` від системи (С5.3) → `heroArchetype` через `identity.archetypes` не чіпати (це 4.5).
Тести: `NewCharacterForm`, `PlayerDraftForm`, квіз DM і гравця, wfrp-квіз; база без `creationQuiz` отримує типовий квіз без світогляду й раси, якщо `lineage: false`.

Відома прогалина: у квізі гравця 5e-чарівник зберігається без двох навичок класу (`usePlayerQuiz.ts:77,240`), а підказка обіцяє їхній вибір. Виправляє сесія квізу (рішення власника 2026-12-23), хвиля 6 цього не чіпає. Завдання 3.8 починати після того, як виправлення влито; еталон квізу гравця знімати вже з ним. Виправлення є на `feat/character-quiz-wfrp` («players pick their class skills», ще не влито): `lib/utils/characters/choices/class-skills.ts` (`classSkillChoice`, `pickedSkillIssues`, `withClassSkills`), сервер відмовляє 422 при неправильній кількості. Після злиття файл переїжджає в d20 разом із 3.6.

**Сценарії живого прогону, частина 3:** DM створює мультикласового 5e-героя Quick і Advanced; гравець відправляє чернетку, DM затверджує; підняття рівня з вибором підкласу; бій із закляттями й критом; герой HOMM; квіз wfrp.

---

## Частина 4. Компендіум, мораль, решта таблиці

| Завдання | Файли | Залежить | \|\| |
|---|---|---|---|
| 4.1 Компендіум: сервер | `lib/server/compendium-import/**`, `systems/d20/server/compendium/**`, `app/api/campaigns/[id]/compendium/**`, `scripts/{srd/convert/spells,import/compendium-coverage-report}.ts` | 3.1 | 4.3, 4.4 |
| 4.2 Компендіум: гейт в UI | `lib/utils/campaigns/rail-model.ts`, `components/content-import/shared/ContentTransferButtons.tsx`, `components/choices/picker/BackgroundPicker.tsx` (або його нове місце), `lib/server/assistant/actions/handoff-*.ts`, сторінка `dm/compendium` | 4.1 | 4.5, 4.6 |
| 4.3 Мораль: тригер і поле | `systems/morale/**`, `lib/utils/abilities/{schema,registry}/**` (тригери), `scripts/shared/systems-index.ts`, `lib/utils/battle/store/{split-participant,types}.ts`, `lib/server/battles/store/{save,load}-battle.ts`, `types/battle.ts`, `lib/utils/rules/systems/meta.ts` | част. 1 | 4.1, 4.4 |
| 4.4 Off-hand | `lib/utils/battle/{attack-phase/**,attack/off-hand.ts}`, `lib/utils/artifacts/off-hand.ts`, `systems/offhand/**`, `lib/utils/rules/systems/types-combat.ts` | част. 1 | 4.1, 4.3 |
| 4.5 Heroscaling: множник і архетипи | `lib/utils/battle/damage/**`, `lib/constants/hero-archetypes.ts` + 21 імпортер, `systems/heroscaling/**` | 3.8, 4.4 | 4.2, 4.6 |
| 4.6 Skilltrees | `lib/{utils,hooks,server}/skills/**`, `components/skills/**`, `lib/api/main-skills.ts`, `lib/{constants,schemas}/main-skills.ts`, сторінки `dm/{main-skills,skills,print/skills}`, `lib/cache/reference-data.ts`, `lib/server/races/update-race.ts`, `systems/skilltrees/**` | 3.4 | 4.2, 4.5 |
| 4.7 Legendary і backfill моралі | `lib/server/battles/mutations/core-action/legendary-mutation.ts`, `lib/utils/battle/actions/legendary-*.ts`, `components/battle/dm/{LegendaryActionDialog,tools}/**`, `components/units/page/LegendaryPanel.tsx`, `lib/hooks/battle/attack/useLegendaryAction.ts`, `scripts/db/backfill-battle-morale-ext.ts` | 4.3, 4.4 | 4.2, 4.6 |

**4.1.** Тип — С6. `ADAPTER_VERSION` → `compendium.version`; рядок `'5etools-2'` той самий, щоб повторний імпорт знаходив свої записи. Спільні `array/object/str` з `adapters/shared` → `lib/utils/common/json-read.ts` (ними користується `media/collect`). `feature-resolution`, `deriveCustomConditions` і категорії в d20.
Тести: 47 наявних файлів тестів без зміни очікувань (лише шляхи); кампанія wfrp: `preview/confirm/options/media/reports` → 404 до розбору тіла, `entries` → 200; `real-file`, `subclass-reimport`, `repository` на тимчасовій БД.

**4.2.** Клієнтський прапорець `ruleSystemOf(rules).compendium`. Тести: рейка wfrp без пункту, рейка dnd5e й homm — з ним; кнопка передачі; `handoff.compendium-*` не пропонується асистентом.

**4.3.** Міграція `…_battle_participant_morale_default` (лише `SET DEFAULT 0`). `participantColumns` у meta моралі; ядро робить злиття, `select` і дзеркало за цим описом, без слова morale. Порядок читання — таблиця С6. `combatStats.morale` у типі ядра зникає; у відповіді API його одну версію додає проєкція моралі. Корінь `system-triggers` у генераторі: `rules/ability-triggers.ts` модуля → `schema/system-triggers.ts` і `registry/system-trigger-rows.ts`.
Тести:

| Випадок | Очікування |
|---|---|
| рядок із колонкою `morale: 1` без `ext` | `effectiveMorale` = 1; після ходу `ext.morale = {cap: 3, value: 1}`, колонка 1 |
| `ext.morale.value: 2`, колонка 1 (після відкоту писала стара збірка) | реліз 1: перемагає колонка; наступний запис вирівнює `ext` |
| реліз 2: рядок із бекапу без `ext.value` | береться колонка |
| wfrp | `ext.morale` не з'являється, колонка 0 |
| `changeMorale` у бою, кінець бою, відкіт | ті самі числа, що до зміни |
| здібність із `trigger.event: 'moraleCheck'` | парситься й спрацьовує; без модуля — неактивна, не помилка |

**4.4.** `secondaryAttack.{pick,assert}`; у `request.ts` лишається «друга атака» без слів light/two-handed. Тести: `action-economy`, усі відмови `OFF_HAND_*` і `NO_OFF_HAND_WEAPON` з тими самими текстами; без модуля `offHand: true` → `OFF_HAND_NOT_ALLOWED`.

**4.5.** `combat.damageScale?(p, value, kind)` замість `applyHeroDmDamageMultiplier` у п'яти місцях; `identity.archetypes?: readonly string[]`; колонка `characters.archetype` лишається. Тест: закріплені `computeFairScaling` і шкода героя HOMM; dnd5e множника не має.

**4.6.** `extract-skills`, `sheet-handler`, `spells/model/dice` отримують нейтральні дані через `participant.skillEntries` (є) і `sheet`. Сторінки → `dmPages` (`dm/system/skills`, `dm/system/main-skills`), старі адреси — `permanentRedirect`. Додати alias `mainSkill` у surface-ratchet. Тести: `module-disable`, `reference-data` з тегами, друк дерева.

**4.7.** Legendary: операція в `SystemServer.battle`, інструмент ДМ через слот `SystemUi.battle.participantTools` (хвиля 5; порядок слота «спершу база» поставив би корону перед лігвом, а зараз вона після: зберегти теперішній порядок; `BubbleDmActions.tsx` і `MapDmTools.tsx` передають `useDmToolsUsage()` інструменти слота); виправити давню помилку: у простому режимі істота з діями лігва без легендарних не має плитки, що відкриває їхнє вікно (`ParticipantActions.tsx`, `needs` слота не потрапляє в набір «у вжитку»; тест, що закріплює стару поведінку, змінити), логіка в `systems/d20/rules/legendary`; `legendaryKinds` лігва лишається в `vocab`. Backfill — за зразком `backfill-d20-ext-state.ts` + знімок із `backfill-ext-common.ts`; рядки з `state.system` і без нього; `assertSeedTarget`; `legacyShapes` моралі отримує форму `morale-column` для `active-battles-report`.
Тести: legendary-дія, опір, лігво з вимкненим модулем; backfill на тимчасовій БД за правилом з розділу «Правила».

**Сценарії живого прогону, частина 4:** імпорт компендіуму в 5e і в HOMM, відсутність розділу у wfrp; бій HOMM із перевіркою моралі (активний бій, створений до релізу); легендарна дія; дві зброї; дерево навичок; старе посилання `/dm/skills`.

---

## Частина 5. Вміст у пакети

| Завдання | Файли | Залежить | \|\| |
|---|---|---|---|
| 5.1 Захист скриптів і читач пакета | `scripts/shared/{seed-target,pack-library}.ts`, 60 імпортерів `seed-library-lib` (лише рядок імпорту) | — | 5.4 |
| 5.2 Тести на пакет | 49 тестів поза `data/library`, `data/library/__tests__/**`, `scripts/templates/heroes-homm/__tests__/**` | 5.1 | 5.3, 5.4 |
| 5.3 Скрипти, dev-сторінка, сторож назв | `scripts/{sim,seed,constructor,db}/**` (12 читачів), `app/(app)/dev/fx-spells/page.tsx`, `lib/utils/battle/fx/spell-preview.ts`, `lib/__tests__/no-content-names.test.ts`, `package.json` | 5.1 | 5.2, 5.4 |
| 5.4 Демо-пакет | `data/templates/demo-5e/**`, `lib/schemas/{demo-pack,template-manifest}.ts`, `lib/utils/templates/manifest.ts`, `scripts/templates/lib/pack.ts`, `lib/server/demo/**`, `data/example-demo*`, `scripts/demo/**` | — | 5.1–5.3 |
| 5.5 Пакет HOMM за рішеннями власника і видалення `data/library` | `data/templates/heroes-homm/**`, `data/library/**`, `scripts/seed/seed-library*.ts`, документи з посиланнями | 5.2, 5.3 | — |

**5.1.**

```ts
export interface PackLibrary {
    bySlug(kind: PackKind, slug: string): PackRow;
    byName(kind: PackKind, name: string): PackRow; // назва в мові `locale`
    rows(kind: PackKind): readonly PackRow[];
}
export function packLibrary(key: string, locale?: 'en' | 'uk'): PackLibrary; // кеш на процес
```

Відсилання між рядками (`raceId`, `spellIds`, `unitId`) розгортаються тим самим кодом, що й `import-pack`. Тест: 174 юніти, 61 закляття, 146 навичок доступні за slug і українською назвою.

**5.2.** Очікувані числа в тестах не змінюються, крім місць зі С7.1. Кожна така зміна — окремий рядок у звіті. `library.test.ts` видаляється після звірки, що `validatePack` перевіряє те саме (унікальні імена, склад тірів, порожні описи); чого бракує — додати у валідатор.

**5.3.** `seed-unit-grid-size`, `sync-unit-initiative`, `import-skills-library` — одноразові, у `scripts/archive` або видалити. `simulate-battle*`, `balance-library` читають пакет; контроль — той самий seed до й після, різниця лише від С7.1. `SPELL_FX_BY_NAME` замінює поле `fx` пакета (усі 45 записів збігаються; один стоїть під старою назвою «Підняття мертвих»).

**5.4.** Схема `DemoPackSchema`: `campaign`, `heroes`, `scenario`, `world`, `battles`, `quests`, `tracks`; токени `demo:<шлях у demoIds>`; перевірка, що кожен токен і кожна назва з `srd-5.2` існує. Маніфест: `internal?: boolean`; `template import --publish` для такого пакета відмовляє, `MANIFESTS` його пропускає в каталозі. `rangerAtLevel20` і добір заклять лишаються кодом (це побудова героя, не текст).
Тести: зібрана кампанія до й після збігається рядок у рядок (на тимчасовій БД, id нормалізовано); `artifactSetsDemoSeed`; скидання демо.

**5.5.** Спершу зміни пакета за питанням 2, `pnpm template:validate heroes-homm`, переклади `uk`; потім окремий коміт із видаленням `data/library`, `seed-library*`, скрипта `seed-library` з `package.json`. Посилання в `ARCHITECTURE.md`, `docs/ARTIFACT-SETS.md`, `docs/architecture/{abilities,content-api,onboarding}.md`.
Публікація шаблону HOMM на прод — один раз, у кінці, за «так» власника.

**Сценарії живого прогону, частина 5:** створити демо з нуля, пройти його бій і карту світу; кампанія з шаблону HOMM: Верховний ліч, Баньші, «Телепортація»; `pnpm balance-library`.

---

## Закриття хвилі

1. Повний `pnpm test:run`, `test:integration` на тимчасовій БД, `system-contract` для `d6pool` з порожнім списком винятків по класах, слотах, виборах і компендіуму.
2. Числа С1 перераховано й записано поруч із «зараз»; залишок словника d20 — новий baseline.
3. `/simplify` на дифі гілки, фінальне рев'ю Opus, оновлені `docs/architecture/{rule-systems,abilities,battle,content-api,onboarding}.md`, `docs/STATUS.md`; спека й план → `docs/archive/superpowers/`.
4. Ранбук прод: міграція `SET DEFAULT` → деплой (реліз 1) → backfill моралі (dry-run, `--apply`) → реліз 2 (читає `ext`, колонку не пише) → `active-battles-report` → окремо `DROP COLUMN`. Реліз 2 — окремий малий коміт, не раніше ніж реліз 1 відстояв без відкоту.

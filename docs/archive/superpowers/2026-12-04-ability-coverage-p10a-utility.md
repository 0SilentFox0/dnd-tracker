# Покриття здібностей 10a — утиліта й narrative — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`. Агенти: лише точкові тести (`pnpm test:run <file>` / `pnpm test:related <files>`), без `git stash/reset/checkout/clean`, без повного `test:run`, без рев'ю після кожної задачі. Коміт наприкінці кожної задачі.

**Goal:** `executionMode: 'utility'` — каст у бою без механік і каст поза боєм з аркуша (ресурс, тест касту, журнал), вердикт `NARRATIVE` у метриці.

**Architecture:** нове значення режиму закляття в наявних схемах; гілка `castUtility` у `castSpell` після оплати/тесту; новий character operation `cast` за зразком `resources` (`defineCharacterOperation` + `characterRoute`), ресурс списується через `ruleSystemOf(rules).magic.resource` на учасникові з `buildCharacterParticipant` і перекладається в `resources.slotsSpent`.

**Spec:** `docs/archive/superpowers/specs/2026-12-04-ability-coverage-p10-utility.md` (розділ 10a).

## Global Constraints
- Ядро не називає систем: ресурс і тест — лише через `ruleSystemOf(rules).magic.resource` / `.magic.tested`.
- Нові JSONB-поля опційні; старі рядки без `executionMode` = `native`. Міграцій БД немає.
- Помилки — `ContentError(API_ERRORS.X, code)`, ключі `errors.*` в обох `messages/{uk,en}`.
- Компоненти не імпортують `@/lib/api/*` — лише хуки; ключі запитів — фабрики (`characterKeys`, `heroKeys`).
- Кирилиця лише в `messages/uk`; коментарі англійською й мінімальні.

## Review Focus
1. Старе закляття без `executionMode` і `manual` поводяться як раніше в бою (manual — 422 / `refuseManual`).
2. Чужий гравець не може кастувати за персонажа (403); персонаж в активному бою — 409.
3. `persistResources` вимкнено → каст пишеться в журнал, ресурси не змінюються (не 409).
4. Нестача слота поза боєм → 409 `OOC_CAST_NO_SLOT`, ресурси не змінені.
5. Кантрип і `ritual` для ритуального закляття не витрачають слот; `ritual` для неритуального → 422.

---

### Task 1: режим `utility` у схемах, формі й книзі

**Files:** Modify `lib/utils/spells/model/schema.ts:814`, `lib/schemas/spells.ts:31`, `types/spells.ts:117` (`SpellRules.executionMode`), `lib/utils/spells/model/read.ts:174-197`, `components/spells/form/forms/SpellFormBody.tsx:105-122`, `components/spells/book/SpellBookPages.tsx:216-250`, `components/battle/wizards/SpellBook.tsx:116,144`, `components/battle/participants/hero/RecommendedSpells.tsx`, `messages/{uk,en}/spells.json` (або чинний namespace форми). Tests: sibling `__tests__` цих файлів.

**Produces:** `type SpellExecutionMode = 'native' | 'manual' | 'utility'` (експорт із `lib/utils/spells/model/schema.ts`), `isUtilitySpell(spell: { executionMode?: string | null }): boolean` у `lib/utils/spells/model/execution.ts`.

- [ ] Тест схеми: `SpellDefinitionSchema` приймає `executionMode: 'utility'`, рядок без поля валідний; `read.ts` повертає `utility` з колонки.
- [ ] Схеми: `z.enum(['native','manual','utility'])` в обох місцях, тип у `SpellRules`. `assertManualActivation` не чіпати.
- [ ] Форма: чекбокс «verified» → `SelectField` з трьома значеннями (`spells.form.execution.{native,manual,utility}` + підказка). Для `utility` сховати секції цілей/resolution/ефектів (ті самі умови, що вже ховають їх для manual — розширити умову через `isUtilitySpell`).
- [ ] Книга: `SpellBookPages` показує `HudPill tone="meta"` «Поза боєм» для utility; гілки `!== 'manual'` лишаються, utility не вважається manual. `SpellBook`/`RecommendedSpells`: utility доступне до вибору (лише manual заблоковане).
- [ ] Тести компонентів: select змінює режим; utility не disabled у `SpellBook`; бейдж видно.
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10a): utility execution mode in spell schema, form and book`.

### Task 2: utility-каст у бою

**Files:** Modify `lib/utils/battle/spell/cast/index.ts` (після `refuseIfUnpayable` / тесту касту), Create `lib/utils/battle/spell/cast/utility.ts`, Modify `messages/{uk,en}/abilityText.json` (`log.utilityCast`). Перевірити `lib/server/battles/action-service/checks.ts:43` і `mutations/spell/cast-preflight.ts:49` — блокують лише `manual` (лишити, додати тест). Tests: `lib/utils/battle/spell/cast/__tests__/utility.test.ts`.

**Consumes:** `isUtilitySpell` (Task 1). **Produces:** `castUtility(params: CastSpellParams, spell: ChosenSpell, state): CastSpellResult` — використовує наявні `completeCast`/`payCastCost` (слот, пул гранту, економія дій через `spendCastEconomy`) і не запускає targeting/resolution/effects/концентрацію.

- [ ] Тест 1 (d20): utility рівня 1 у бою → `success: true`, слот 1 рівня −1, `hasUsedMainAction` (або bonus для `cost: 'bonusAction'`), один рядок `abilityText.log.utilityCast { caster, spell }`, цілі не змінені, `activeEffects` не додано, концентрації немає.
- [ ] Тест 2: кантрип utility — слот не витрачено. Тест 3: нема слота → наявна відмова `noSlots`.
- [ ] Тест 4 (тестова система, фікстура з `d6pool`/тестовим `magic.tested` як у наявних cast-тестах): провал тесту → поводиться як звичайний провалений каст (ефектів немає, рядок провалу є).
- [ ] Тест 5: `manual` → як і раніше `refuseManual`; checks.ts: utility проходить, manual 422.
- [ ] Реалізація: у `castSpell` одразу після тесту касту `if (isUtilitySpell(spell.definition)) return castUtility(...)`; цілі ігноруються (порожній масив). Якщо тест касту провалено — наявна гілка провалу спрацьовує раніше.
- [ ] `pnpm test:related lib/utils/battle/spell/cast/index.ts lib/utils/battle/spell/cast/utility.ts` → PASS; коміт `feat(p10a): utility spells cast in battle without mechanics`.

### Task 3: каст поза боєм — сервер

**Files:**
- Modify `lib/schemas/out-of-combat.ts` — `utilityCastSchema = z.object({ spellId: z.string().min(1), castLevel: z.number().int().min(0).max(9).optional(), ritual: z.literal(true).optional() })`, тип `UtilityCastInput`.
- Create `lib/utils/characters/resources/cast-spend.ts` — `slotsSpentAfterCast(before: StoredSpellSlots, after: StoredSpellSlots, slotsSpent: Record<string, number>): Record<string, number>` (для кожного ключа, де `after.current < before.current`, додати різницю).
- Create `lib/server/characters/core/utility-cast-handler.ts` — `castUtilityFor({ access, character }: CharacterGate, body: UtilityCastInput)`.
- Create `lib/server/characters/operations/cast.ts` — `castOperation = defineCharacterOperation({ name: 'cast', schema: utilityCastSchema, gate: requireCharacterAccess(...) /* як у resources.ts */, run: castUtilityFor })`, `POST = characterRoute(castOperation)`.
- Create `app/api/campaigns/[id]/characters/[characterId]/cast/route.ts` — `export { POST } from '@/lib/server/characters/operations/cast'`.
- Modify `lib/constants/character-log.ts` (`SPELL_CAST: 'spell_cast'`), `lib/utils/characters/resources/describe-log.ts` (case → `rest.log.spellCast` з params `spell`, `level?`, `test?`), `lib/constants/api-errors.ts` (`OOC_CAST_NOT_UTILITY` 422, `OOC_CAST_UNKNOWN_SPELL` 422, `OOC_CAST_NO_SLOT` 409, `OOC_CAST_NOT_RITUAL` 422), `messages/{uk,en}/rest.json`, файл `errors.*` в `messages/{uk,en}`. Якщо є OpenAPI-реєстр маршрутів (ратчет), додати маршрут.
- Tests: `lib/utils/characters/resources/__tests__/cast-spend.test.ts`, `lib/server/characters/core/__tests__/utility-cast-handler.test.ts` (за зразком тестів `resources-handler`).

**Handler order:**
1. `spell = prisma.spell.findFirst({ where: { id, campaignId } })`; немає → 422 `OOC_CAST_UNKNOWN_SPELL`; `!isUtilitySpell` → 422 `OOC_CAST_NOT_UTILITY`.
2. Доступ: `requireCharacterAccess` дає власника або ДМ; інший гравець → 403 (через gate).
3. `assertNotInActiveBattle(character.campaignId, [character.id])`.
4. `{ participant } = await buildCharacterParticipant(character, { maxLevel, rules })`; `participant.spellcasting.knownSpells` не містить `spellId` → 422 `OOC_CAST_UNKNOWN_SPELL`.
5. `ritual` без `spell.definition.ritual` → 422 `OOC_CAST_NOT_RITUAL`. `level = body.castLevel ?? spell.level`, `< spell.level` → 422.
6. Ресурс: `resource = ruleSystemOf(rules).magic.resource`; якщо є, `level > 0`, не ritual: `slotKey` через наявний `resolveChosenSlot`/`spellSlotKey` (як у `castCostOf`), `canCast` false → 409 `OOC_CAST_NO_SLOT`; `after = resource.spend(participant, { level, slotKey })`.
7. Тест: `tested = ruleSystemOf(rules).magic.tested`; якщо є — `tested.castTest({ caster: participant, spell, magic, rules, rng: serverRng() })` (джерело `spell`/`magic` — як у `prepare-cast-test.ts`); результат `{ success, margin, miscast }` у журнал; мискаст не застосовується.
8. Транзакція (як у `editResourcesFor`): `lockCharacters`; якщо `rules.outOfCombat.persistResources` і слот витрачено — `resources.slotsSpent = slotsSpentAfterCast(before, after, ...)`, `tx.character.update`; завжди `writeCharacterLog(tx, [{ kind: SPELL_CAST, data: { spellId, name, castLevel: level, ritual?, spent?: slotKey, test? } }])`.
9. Відповідь `{ resources, log }`.

- [ ] Тести `slotsSpentAfterCast`: без змін; рівень 1; pact; накопичення до наявного значення.
- [ ] Тести обробника: власник d20 рівень 1 → слот у `slotsSpent['1']`, журнал `spell_cast`; кантрип → без витрати; ritual для ритуального → без витрати; ritual для неритуального → 422; нема слотів → 409 і ресурси не змінені; `persistResources: false` → 200, журнал є, ресурси не змінені; не utility → 422; не відоме персонажу → 422; активний бій → 409; чужий гравець → 403; ДМ → 200; тестова система → `data.test` присутній.
- [ ] `describeCharacterLog` для `spell_cast` → `{ key: 'rest.log.spellCast', params }`; оновити `label-keys-rest` тест, якщо він перелічує види.
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10a): out-of-combat utility cast endpoint`.

### Task 4: каст поза боєм — клієнт

**Files:** Modify `lib/api/characters.ts` (`castUtilitySpell(campaignId, characterId, body: UtilityCastInput)` через `campaignPost`), `lib/hooks/characters/useOutOfCombat.ts` (`useUtilityCast(campaignId, characterId)` — `useCrudMutation`, `invalidateKeys: heroKeys(...)`), барел `lib/hooks/characters/index.ts`, Create `components/character-profile/hero/UtilityCastButton.tsx`, Modify `components/character-profile/hero/ProfileSpellBook.tsx` (кнопка під `SpellDetail` для utility, лише якщо `useProfile()` дає право редагувати — власник або ДМ), `lib/server/spells/book-spells-by-ids.ts` (`BOOK_SPELL_SELECT` + `ritual`, щоб кнопка знала про ритуал), `lib/onboarding/whats-new.ts` (`{ id: '2026-12-04-utility-cast', date: '2026-12-04', audience: 'all' }`), `messages/{uk,en}/whatsNew.json`, тексти кнопки в namespace аркуша. Tests: `components/character-profile/hero/__tests__/UtilityCastButton.test.tsx`.

**Consumes:** маршрут Task 3, `isUtilitySpell`.

- [ ] Кнопка «Кастувати»: для d20 (якщо `slots` не порожні й рівень > 0) — `SelectField` рівня від `spell.level` до найвищого слота; чекбокс «Ритуал» для ритуального; кантрип — одна кнопка. Успіх → `useNotify` з назвою й (для тестової системи) результатом тесту; помилка → перекладений `errors.*`.
- [ ] Тести: кнопки немає для native/manual і без права редагування; виклик хука з `{ spellId, castLevel }`; ритуал передає `ritual: true`.
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10a): cast utility spells from the character sheet`.

### Task 5: метрика — `NARRATIVE` і автоклас `utility`

**Files:** Modify `scripts/content/lib/classify.ts`, `scripts/content/lib/report.ts`, `scripts/content/lib/load.ts` (тип), тести `scripts/content/lib/__tests__/` (наявні або нові).

- [ ] `Verdict` += `'NARRATIVE'`; `AutoClass` += `'utility'` (`row.executionMode === 'utility'`, перевірка до `manual`).
- [ ] `finalVerdict`: якщо `manual === 'NARRATIVE'` → `'NARRATIVE'` для будь-якого автокласу; `utility` → `manual ?? 'UNREVIEWED'`.
- [ ] `report.ts`: `LABELS` += `NARRATIVE`, `AUTO_CLASSES` += `utility`; рядок підсумку показує частки FULL/PARTIAL від `total − NARRATIVE`; NARRATIVE не потрапляє в `topKeys`.
- [ ] Тести: класифікація utility; NARRATIVE над noteOnly/manual/empty; підрахунок часток.
- [ ] `pnpm test:run scripts/content` → PASS; коміт `feat(p10a): narrative verdict and utility class in coverage metric`.

### Task 6: дані й вердикти

**Files:** `scripts/srd/overrides/spells-utility.ts` (і суміжні override-файли SRD), `scripts/templates/grim-d100/` (заклинання NC, таланти NARR), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`.

- [ ] SRD: рядки з ключами `OOC_UTILITY`, `NARRATIVE_UTILITY` → `executionMode: 'utility'`; суто оповідні (Prestidigitation, Thaumaturgy, Druidcraft, Message, Minor Illusion-подібні) → вердикт `NARRATIVE`; ті, що потребують 10b–10d (Tongues — тривалість, Augury — запит ДМу, Teleport — мапа), → `PARTIAL` з ключем наступної підчастини (`SHEET_DURATION`, `DM_RESOLUTION`, `MAP_UTILITY`).
- [ ] Grim: заклинання `NC` → `utility` + той самий розподіл вердиктів; таланти `NARR` → `note`-ефект з текстом перку + `NARRATIVE`.
- [ ] Нові uk-тексти перекласти (en у джерелі, uk у відповідних `uk`-полях шаблону).
- [ ] `pnpm content:coverage --template srd-5.2` і `--template grim-d100` до/після → записати в `docs/STATUS.md`.
- [ ] Коміт `data(p10a): utility spells and narrative verdicts`.

### Завершення гілки (контролер)
`pnpm test:ratchets`, один повний `pnpm test:run`, `tsc` (`NODE_OPTIONS=--max-old-space-size=8192`), `pnpm cycles`, `pnpm lint:dirs --changed main`; одне Opus-рев'ю + один фікс-прохід; `/simplify` (1 агент); `docs/architecture/abilities.md` + `battle.md` (розділ «Утиліта, Ч10a»), `docs/STATUS.md`. Шаблони не публікувати; merge лише після «так»; push не робити.

# Аудит коду 2026-11-28: якість, декомпозиція, дублювання, межа core↔systems

## 1. Обсяг і метод

- Діапазон: база `3fdfcfeed` (закриття хвилі 4, 2026-11-19) → HEAD `8e5a03984` (main). 1250 комітів; `lib components app systems types`: 3892 файли, +200 912 / −26 497 рядків; файлів TS/TSX без тестів 4116 → 5098.
- База оцінок: `2026-11-18-quality-reaudit.md` (загальна ≈7.6; модульність 6.5, перевикористання 7.0, якість коду 8.0, шари 9.5).
- 9 зрізів (`2026-11-28-audit-slices/`): F1 межа, F2 бойовий рушій, S1 battle UI, S2 world/maps, S3 wfrp, S4 d20+модулі, S5 server/api/hooks, S6 решта UI, S7 клони й метрики.
- Запускалось: `pnpm cycles` (0 SCC), сканери `system-ratchet.ts` у режимі звіту, grep/wc/git diff, AST- і regex-підрахунок довжин функцій, власний сканер клонів.
- Не запускалось: тести, `tsc`, eslint, jscpd (завантаження пакета заблоковано), браузер. Безпека, тести/покриття, MCP у цьому аудиті не оцінювались.
- Оркестратор перевірив у коді 10 знахідок (позначка ✔ у §3). Одну знахідку знято, дві понижено (§3, «Знято й понижено»).

## 2. «Було / стало»

### Виміри

| Вимір | Було | Стало | Чому |
|---|---|---|---|
| Якість коду | 8.0 | **7.3** | `as any`/`@ts-ignore` 0, циклів 0. Але `as unknown as` 47 → 59, `as never` 40 → 52, `eslint-disable` 14 → 23; 46 файлів >500 рядків, 7 >700; ціль «0 функцій >150 у lib/server» знову порушена |
| Декомпозиція | ≈8.5 (хуки 8.5, шари 9.5) | **7.0** | Шари тримаються (0 `@/lib/api`/`fetch` у UI, тонкі `route.ts`), але нові god-вузли: `resolveAttackCore` 629, `castSpell` 608, `WorldMapView` 607, `useMapArtEditor` 581, `page-client.tsx` світу 959; «0 хуків >300» порушено 3 хуками |
| Дублювання / reuse | 7.0 | **7.3** | Клонових пар ≥12 рядків 38 → 7 (інший сканер, нижня межа), старі клони world/wfrp закриті, примітиви мають канон. Нові паралелі у world/maps (2 fog-конвеєри, 2 undo/redo), 114 інлайнових clamp (було ~68) |
| Core↔systems | 6.5 | **7.0** | Імпорти 0, літерали систем у ядрі 0, колонки схеми 18 → 3. Але сканери не бачать словник бази wfrp у ядрі, ключі чужих i18n-namespace-ів і таблиці систем у `core.prisma`; surface стоїть (971 → 967) |

### Області

| Область | Було | Стало | Чому |
|---|---|---|---|
| Бойовий рушій і сервер | ≈8.0 | **7.7** | Усі інваріанти CLAUDE.md тримаються (один писар snapshot, дельти, `advanceTurn`); росте `castSpell`, новий `createCounterWindowMutation` 329 рядків, `removeEffects` обходять у 4 місцях |
| Battle UI + хуки | 7.5 | **7.9** | `BattleMap`/`MapStage` зменшились, DM-панель розрізана на `dm/tools/`, hazard-WebGL чистий; мінус: плоска `lib/hooks/battle` (115 файлів), витік режиму maze в core-компоненти |
| World / мапи / редактор | 7.0–7.5 | **6.0** | Найбільший регрес: 7 файлів >500, 61 функція >120 рядків, паралельні fog/undo/камера; типізація й шари чисті |
| wfrp | 7.5 | **6.7** | Система подвоїлась (20.5k → 39.5k рядків) без жодного аддона; `resolve-attack.ts` 357 → 1435, `downtime-handler.ts` 542 → 629 (радили розбити, не зроблено) |
| d20 + модулі | 7.5 / 6.5 | **7.0** | d20 більше не називає аддони, 0 імпортів між модулями; домени morale/skilltrees/artifactsets досі структурно в ядрі, аддони ходять у нутрощі d20 |
| Server / API / хуки даних | ≈9.0 | **8.6** | 204 тонкі `route.ts`, фабрика контенту на 42 маршрутах; prisma у 11 handler-файлах `app/api`, 8 server-файлів >500 рядків |
| Решта UI | 8.0 (kit) | **7.7** | Сирих контролів 0, kit прийнятий широко; `ProfileEditor` 472-рядкова функція, 36 діалогів-форм з однаковим draft-патерном |

**Загальна за чотирма вимірами: ≈7.2** (було ≈7.5 за тими самими чотирма). З загальною 7.6 попереднього аудиту напряму не порівнюється: там у середнє входили безпека, тести, MCP, UI-kit, яких тут не міряли.

## 3. Перевірені дефекти

Critical: немає.

### Important

**Межа core↔systems**

1. ✔ **Ядро пише ключі i18n-namespace-ів, якими володіють системи.** 14 рядків у 8 файлах (+7 `skillTree.placement.*` у `lib/utils/skills/progression/placement.ts:12-38`): `battleD20.*` у `lib/utils/battle/attack/process/thorns.ts:57`, `spell/cast/move-self.ts:142,153`, `turn/effects.ts:79`, `store/reject.ts:40`, `lib/utils/abilities/registry/effects/hp.ts:183,432,496`; `lairLog.*` у `lib/server/battles/mutations/participants/patch-participant-mutation.ts:59-60`, `store/reject.ts:8`; `moraleLog.rejectFirst` у `reject.ts:20`; `inspirationLog.rollMode` у `lib/utils/battle/attack/inspiration.ts:7`; `useTranslations('retaliationLog')` у `components/battle/overlays/ActionResultCard.tsx:64`. `battleD20` є пакетом лише бази d20 (`systems/d20/meta.ts:11`), тому під wfrp ці шляхи можуть дати сирий ключ. Досяжність у рантаймі не перевірена.
2. ✔ **Словник бази wfrp у ядрі, сканер його не бачить.** Fortune/Fate/Sin у `types/characters.ts:412-414,441,472,505-506`, `lib/schemas/out-of-combat.ts:30,63,74,103-104`, `lib/server/characters/core/roll-handler.ts:27,90,145,147,207`; прихований розрізнювач системи в `lib/utils/characters/resources/edit.ts:21-37` (`opts.fateMax === undefined` = «d20 чи wfrp»); 49 кодів помилок wfrp у `lib/constants/api-errors.ts` (55-68, 287-303, 446, 547-581); log-типи в `lib/constants/character-log.ts:15-21`.
3. **Таблиці систем у `prisma/schema/core.prisma`**: `Career`/`CareerBase` (`:829`, `:1808`), `Background` (`:804`), `Skill`/`MainSkill` (`:683`, `:899`); ядро читає напряму (`lib/cache/reference-data.ts:208-218`, `lib/server/campaigns/campaign-refs.ts:66-68`); `CONTENT_KINDS` статичний union з видами систем (`lib/constants/content-kinds.ts:1-15`).
4. ✔ **Surface-ratchet не знижується і мовчки приймає ріст.** 201 файл / 971 → 203 / 967; за цей час 5 нових файлів (+24 влучання), зокрема id плитки `pLair` у новому core-коді (`lib/utils/battle/dm-tools/catalog.ts:25,84`), `components/battle/dm/tools/ParticipantActions.tsx` 12. `writeSnapshots` (`scripts/shared/system-ratchet.ts:526-556`) перезаписує baseline без перевірки росту. `.github` і `.husky` відсутні: жоден ratchet нічого не блокує. `props-budget-exempt` теж виріс (5 → 6, `WorldMapView` 12 → 14).
5. ✔ **База d20 читає контекст модуля skilltrees із продубльованою формою**: `systems/d20/server/balance.ts:14-19` (`defineContextExt<…>('skilltrees')`, коментар це визнає). Зміна форми у власника (`systems/skilltrees/server/participant/context.ts:19`) мовчки ламає баланс.
6. **Немає публічної поверхні ядра для логіки систем.** 399 різних шляхів ядра з `systems/` (86 під `@/lib/utils/battle/*`, було 74); аддони імпортують нутрощі d20 (14–15 імпортів у 7 модулях, напр. `systems/offhand/rules/off-hand.ts:9-11`, `systems/opportunity/rules/opportunity.ts:23,27`).
7. ✔ **d20-механіки й домени модулів у ядрі.** Теки `lib/utils/battle/{d20-rider,weapon-mastery}` (споживач лише d20); літерал `damageModel === '5e'` у `lib/utils/characters/classes/armor-class.ts:18`, `lib/utils/battle/participant/from-unit.ts:256`, `lib/server/battles/participant/from-character.ts:529`; `morale`/`moraleCap` у `combatStats` (`types/battle.ts:245-246`, `lib/utils/battle/store/split-participant.ts:31,124,161-166`); шов магії з термінів wfrp (`lib/utils/battle/flows/percentile-input.ts:32-35`, `spell/cast/index.ts:234,273,278,458`); слоти заклять у `counter-window-mutation.ts:52,79-86`; `hero.spellcasting?.spellSlots` у `components/battle/turn/MyTurnControls.tsx:149-153`.
8. ✔ **Режим maze поза реєстром режимів** (43 згадки): `useTranslations('battleDm.maze.toolbar')` у `components/battle/participants/ParticipantRow.tsx:72` і `dm/tools/ParticipantActions.tsx:106` (плюс дубль `maskedIds`, `:108-110`), `lib/hooks/battle/useBattleActions.ts:73-74`, `lib/utils/battle/grid/walls.ts:136`, `grid/map-library.ts:34`.

**God-функції та файли**

9. ✔ `systems/wfrp/rules/combat/resolve-attack.ts` 1435 рядків, `resolveAttackCore:807` 629 рядків. Найбільший файл і функція репозиторію.
10. ✔ `app/campaigns/[id]/dm/world/page-client.tsx` 959 рядків (один компонент) поруч із `lib/hooks/world/useWorldEditorPage.ts:51` (функція 483; setState під час рендера, `:70-90`).
11. ✔ `lib/utils/battle/spell/cast/index.ts:82` `castSpell` 468 → 608; клон fizzled/cancelled `:398-411` ↔ `:414-428`.
12. ✔ `components/world/map/WorldMapView.tsx:194` (функція 607) і `lib/hooks/battle-maps/useMapArtEditor.ts:155` (функція 581, власна історія `:110-284`).
13. ✔ `lib/server/battles/mutations/counter-window/counter-window-mutation.ts:91` 329 рядків (новий файл); `lib/utils/battle/pipeline/run-battle-mutation.ts:316` 215 → 287; `mutations/spell/spell-mutation.ts:60` 188.
14. `systems/wfrp/server/downtime-handler.ts` 629 рядків, 6 прямих `prisma.*` + 3 `$transaction`, без юніт-тесту; `ui/battle/MomentumPanel.tsx` 308 рядків / 10 `useState`; `wfrpCastTest` ~295 (`rules/magic/cast-test.ts:115`), `planPeriod` ~246.
15. Файли >700 у рушії: `from-character.ts` 800, `grid/map-scene.ts` 790 (у `grid/` лежить планувальник взаємодій із правилами атаки), `spell/spell-targeting.ts` 746 (`resolveRaw:409` 231).
16. `components/character-profile/ProfileEditor.tsx` 517 (функція 472), `story/GoalList.tsx` (функція 253, правило прав у UI), `lib/hooks/battle/useBattleMapScene.ts:36` 286, `components/battle/setup/map/shared/GridCalibration.tsx:36` 240.

**Правила та дублювання**

17. ✔ **`removeEffects` обходять у 4 місцях** (прямий `activeEffects.filter` без каскаду `linkedTo` і `syncExhaustion`): `lib/utils/battle/d20-rider/held.ts:46`, `lib/utils/battle/actions/effects.ts:86`, `systems/deathsaves/rules/state.ts:77`, `lib/utils/battle/participant/fallen.ts:14`. Поведінкового дефекту зараз немає (ці ефекти не мають привʼязаних), але правило CLAUDE.md порушене.
18. **Паралельні конвеєри у world/maps**: fog-канвас `components/world/map/WorldFog.tsx:133-558` ↔ `components/battle/map/fog/FogSurface.tsx:82-315` (різні DPR-капи 2 і 1.5); undo/redo `useMapArtEditor.ts:110-284` ↔ `lib/hooks/battle-maps/useTileEditor.ts:64-132`; камера `lib/utils/common/viewport-math.ts` ↔ `lib/utils/battle/camera/camera.ts:65-77` + третій wheel-стек `lib/hooks/scenario/useGraphViewport.ts:118-132`.
19. **Дублі за наявних common-примітивів**: 3 ручні localStorage-хуки (`lib/hooks/battle/useHudVisibility.ts:15-60`, `useBattleViewMode.ts:19-50`, `useFogMemory.ts:35-104`) при `createStorageValue`; 10 ручних Escape-слухачів при `useEscape`; 3 `setInterval`-годинники; локальні `clamp`/`signed`/`isRecord` (`lib/utils/battle/map-art/stamp-snap.ts:12`, `systems/wfrp/ui/rules/TablesSection.tsx:23`, `lib/utils/battle/view/damage-breakdown.ts:11`, `lib/server/compendium-import/adapters/spell-patterns/choice-help.ts:24`).
20. ✔ **Запити й транзакції у handler-файлах `app/api` поза `lib/server`**: 11 файлів, найважчі `characters/draft/create-draft.ts:63,96` (`$transaction`), `ai/ai-handlers.ts:97,182` (492 рядки, 9 хендлерів, inline Zod), `app/api/pusher/auth/channel-access.ts:28,50,72`. Ratchet `route-no-prisma` дивиться лише на `route.ts`.
21. **`lib/hooks/battle/` плоска, 115 файлів**, барель 145 рядків; `BattleSceneContext` на 66 споживачів змішує швидкі й повільні поля (вплив на ре-рендери не виміряно).
22. **Тренд кастів**: `as unknown as` +26%, `as never` +30%, `eslint-disable` +64%; у рушії `as X` 263 → 299, non-null `!` 3 → 10 (`lib/server/battles/mutations/plan/plan-update-mutation.ts:35`, `lib/utils/battle/spell/cast/extension.ts:21,29,35`).

### Minor (скорочено)

- Клони ≥12 рядків: `components/spells/list/SpellGroupAccordion.tsx:110` ↔ `systems/skilltrees/ui/content/skills/list/SkillGroupAccordion.tsx:60` (17); `components/battle/list/ActiveBattleBanner.tsx:19` ↔ `BattleRow.tsx:17`; `lib/hooks/world/useWorldEditorPage.ts:284` ↔ `useWorldPlay.ts:70`; `lib/utils/battle/store/persist-consumables.ts:28` ↔ `persist-ingredients.ts:77`; `add-participant-mutation.ts:63-87` ↔ `refresh-sources-mutation.ts:30-54`; `DesktopBattleLayout.tsx:41` ↔ `MobileBattleLayout.tsx:38`; `systems/d20/ui/rest/RestBadges.tsx` ↔ `systems/wfrp/ui/RestBadges.tsx`.
- wfrp: «зняти N HP» написано 4 рази (канон `rules/combat/direct-damage.ts:35`); преамбули мутацій (`requireActor` ×22, перевірка `momentumModel` ×6); 7 `as unknown as` (`rules/slots.ts:88,93,105,109`); `server/index.ts` 406; `createWfrpDraft` без тесту.
- Рушій: обгортка «відстань між учасниками» ×7; перепривʼязка `turnIndex` у 3 реалізаціях (`patch-participant-mutation.ts:160-170`, `add-participant-mutation.ts:237-256`, `maze/maze-tunnel.ts:50-60`); 20 читань годинника в «чистому» `lib/utils/battle`; 131 функція з ≥5 позиційними параметрами; `planAudio` ловиться двічі.
- d20/модулі: два механізми стану модуля (`registerD20Ext` проти `D20_STATE.extend`); `systems/unitstacks/index.ts` порожній аддон; legacy-fallback без умови видалення (`systems/lair/rules/state.ts:31-47`, `split-participant.ts:161`); d20 називає `inspiration` у rules; `ConditionsSection.tsx:23` хардкодить `artifactSets`; 26 функцій >120 (`useSkillTreeEditor` 267, `BackgroundForm` 238, `runCoreAction` 218); 48 імпортів приватних компонентів ядра з UI модулів.
- Ядро: `hpTerm: 'hp' | 'wounds'` і `result.kind === 'percentile'` як приховані розрізнювачі; дефолти секцій d20 у `lib/utils/rules/defaults.ts:5-37`; 18 тонких оболонок видів систем у `app/campaigns/[id]/dm/{classes,backgrounds,main-skills,skills}`; параметр `d20Roll` при `max(100)` (`lib/schemas/battles.ts:438`).
- Server/хуки: 8 файлів >500 (`campaigns/action-service.ts` 688, `assistant/proposals.ts` 662, `battle-maps/library-service.ts` 636, `characters/operations/patch.ts` 618); три `action-service.ts` однакової форми; `useCompendiumImport` 313 (>300) і схожий `useContentImport` 280; `keys.ts` немає в `lib/hooks/account`; `lib/utils/api/api-auth.ts` імпортує `@/lib/db`.
- UI: `WorldPlayClient.tsx:40-392` сам компонує дані; ~93 сирих `<label>` у 49 файлах (правило raw-controls їх не бачить); 36 `*Dialog.tsx` з локальним draft-станом без спільного `FormDialog`; `ui-scale-exempt` 68 записів, нові файли потрапляють туди одразу; dev/demo-код (1533 рядки) у прод-теках battle; FX: 19 функцій >120, дублі `wing`/`leaf`.
- Документація: розділ Ratchet у `docs/architecture/rule-systems.md` застарів.

### Знято й понижено після перевірки

- **Знято**: «`system-surface-exempt.json` виріс на 372 рядки» (S6-I5). Файл переїхав у `ratchets/`, тому diff показує його як новий; реальна динаміка 971 → 967 влучань (пункт 4).
- **Понижено до Minor**: «prisma у `page.tsx`» (S6-I4). CLAUDE.md дозволяє серверному `page.tsx` читати дані; фактично це 19 файлів (не 12), варті уваги лише `app/campaigns/page.tsx` (4 запити, ручна обробка `P1001`, 394 рядки) і `[id]/page.tsx` (398).
- **Звужено**: пункт 20. Сусідній handler-файл дозволений правилами; дефект у транзакціях і запитах поза `lib/server` та сліпому ratchet.
- **Суперечність оцінок core↔systems** (S2 9, S5 9.5 проти F1 7.0): зрізи S міряли лише те, що бачать сканери (імпорти, літерали), у своїй зоні. За основу взято F1, який міряв невидиме сканерам.
- **Суперечність щодо дублювання** (F2 8.0, S7 7.5, S2 6.0): не суперечність, а різні зони; у підсумку 7.3.

## 4. План виправлень (смуги з непересічними файлами)

Смуга 0 йде першою й сама: вона чіпає файли з багатьох зон. Смуги 1–6 після неї паралельні. Смуга 7 після 2 і 5.

| Смуга | Що | Файли | Зусилля |
|---|---|---|---|
| **0. Швидкі виправлення й ворота** | (а) 4 × `removeEffects` (п.17); (б) `system-ratchet --write` відмовляє на рості, pre-push з `cycles` + surface + literals (п.4); (в) скан owned-namespace-ів у сканері, 21 ключ назад у core-namespace або в хук системи (п.1); (г) канонічні `clamp`/`signed`/`isRecord` + ESLint-правило на інлайн-clamp; (ґ) storage-хуки на `createStorageValue`, `useEscape`, `useNow` (п.19); (д) `keys.ts` для `account`, оновити `rule-systems.md` | `scripts/shared/system-ratchet.ts`, `ratchets/`, 9 файлів з п.1, 4 з п.17, точкові правки | S (кожен пункт S, разом ≈M) |
| **1. Бойовий рушій** | `castSpell` на фази (`prepare-cast-test`, `begin-sustain`, одна `fizzle`); `createCounterWindowMutation` на файли з явним `deps`; фази `runGuardedBattleOperationCore`; `spell-targeting.ts` на обробники; `map-scene.ts` → `interaction/`; `participantDistance`, `reanchorTurnIndex` | `lib/utils/battle/{spell,pipeline,turn,grid}`, `lib/server/battles/mutations/{counter-window,spell,participants,add-participant,maze,plan}` | M–L |
| **2. wfrp** | `resolveAttackCore` на кроки в `rules/combat/resolve-attack/`; `server/downtime/repo.ts` + тест `undoPeriod`; `MomentumPanel` на секції; `requireOwnTurnActor`/`assertParticipantMomentum`/`inflictWounds`; `wfrpCastTest`, `planPeriod`; тест `createWfrpDraft` | `systems/wfrp/**` | L |
| **3. World / мапи** | `page-client.tsx` світу → layout-компоненти, ціль ≤250; `useWorldEditorPage` → selection/dialogs; `WorldMapView` → geometry/gestures; `useFogCanvas` для `WorldFog` + `FogSurface`; `useUndoStack` для art/tile; `useMapArtEditor` на підхуки; `WorldPlayClient`; `library-service.ts` | `components/{world,maps}`, `components/battle/map/{fog,art}`, `lib/hooks/{world,battle-maps}`, `app/campaigns/[id]/dm/world`, `lib/server/battle-maps` | L |
| **4. Battle UI** | підтеки `lib/hooks/battle/{scene,attack,spells,camera,map-tools,dm,dev}`; maze через слот `MapModeUi` + ratchet на ключі режимів (п.8); `useBattleMapScene`, `MyTurnControls` → `useMyTurn`, `ConditionsDialog`, `GridCalibration`; поділ `BattleSceneContext` з вимірюванням profiler-ом | `components/battle/**` (крім `map/fog`, `map/art`), `lib/hooks/battle/**` | M |
| **5. d20 + модулі** | `systems/d20/rules/public.ts` + lint «аддон → d20 лише через нього»; `powerParts` замість читання ext skilltrees (п.5); `d20-rider` і `weapon-mastery` у `systems/d20/rules`; єдиний предикат `isFiveE`, `damageModel` у participant-hook; один механізм стану модуля; god-форми (`BackgroundForm`, `ClassBasicsTab`, `useSkillTreeEditor`, `runCoreAction`); `unitstacks` | `systems/{d20,skilltrees,artifactsets,morale,…аддони}`, `lib/utils/battle/{d20-rider,weapon-mastery,participant}`, `lib/server/battles/participant/from-character.ts`, `lib/utils/characters/classes/armor-class.ts` | M–L |
| **6. Server/API + решта UI** | запити з 11 handler-файлів у `lib/server/<domain>`, ratchet на весь `app/api`; `ai-handlers.ts` на підтеки; `campaigns/action-service.ts` на members/settings/template + спільний каркас операцій; `app/campaigns/page.tsx` → `lib/server/campaigns/list-for-user.ts`; `ProfileEditor`, `GoalList`; `FormDialog` + `useDraftState`; `GroupAccordion` | `app/api/**` (крім battles), `lib/server/{campaigns,assistant,scenario,show,characters/draft}`, `components/{character-profile,common,spells/list}`, `app/campaigns/page.tsx` | M–L |
| **7. Словник систем із ядра** (після 2 і 5) | Fortune/Fate/Sin → нейтральні `pools`/слот системи, `resources.edit` як хук `SystemServer`; 49 кодів помилок і log-типи wfrp через `meta.vocab`; `vocabTokens` бази в сканері (п.2); `prisma/schema/systems/{wfrp,d20,skilltrees}.prisma`, `CONTENT_KINDS`/`MODULE_MODELS` з meta (п.3); барелі `lib/utils/battle/kit` + `lib/server/systems/kit` з baseline 399 (п.6); `morale` зі `combatStats` у `ext.morale`; перші аддони wfrp (`wfrp-psychology`, `wfrp-downtime`) | `types/characters.ts`, `lib/schemas/out-of-combat.ts`, `lib/utils/characters/resources`, `lib/constants/{api-errors,character-log,content-kinds}.ts`, `prisma/schema`, `lib/utils/rules/systems` | L |

Порядок за віддачею: 0 → (2, 3 як найбільші регреси) → 1, 4, 5, 6 → 7. Смуга 7 потребує окремого плану: міграція даних `combatStats.morale` і перенос моделей між файлами схеми. Перенос моделі між файлами схеми БД не змінює, але це треба підтвердити `prisma migrate diff`.

## 5. Що новий код зробив гірше і що краще

**Гірше**

- **World/maps** (≈+25k рядків: map art, шари, слід, туман, тайли): 5 нових god-вузлів і три паралельні конвеєри (fog, undo, камера). Єдина область з регресом у всіх вимірах, крім межі.
- **wfrp** (+40k рядків): росла всередині однієї бази; `resolve-attack.ts` учетверо, порада розбити `downtime-handler` не виконана. Разом із системою в ядро зайшов її словник (ресурси, 49 кодів помилок, log-типи), якого жоден сканер не рахує.
- **Рушій**: тест касту системи (+140 рядків у `castSpell`) і вікно контрзаклинання додані в наявні оркестратори; шов магії названо термінами wfrp.
- **Ratchet-и**: нові core-файли DM-інструментів потрапили в surface-baseline без спротиву; `ui-scale-exempt` (68) і `props-budget` приймають нові записи. Без CI і pre-push «лише зменшується» тримається на дисципліні.
- **Касти та приглушення** ростуть швидше за код (+26…64% при +24% файлів).

**Краще**

- Закрито з минулого аудиту: редакція учасників на allowlist, Zod-схема snapshot на читанні, fail-closed rate limit, `spell-mutation.ts` 1008 розбито на 8 файлів, `CHUNK_SIDE` один, клони world/editor і wfrp draft зникли, сканер бачить аддони й camelCase, literals 5 → 3 (лише `scripts/db`), колонки схеми 18 → 3.
- Нові підсистеми зроблені добре: DM tools drawer (блоки 60–171 рядків, реєстр), hazard-WebGL (dispose, context-lost, спільний ticker), hex-сітка локалізована в `grid/`, phone/desktop layout зі спільними слотами, фабрика контенту з модульними операціями без назв систем.
- Battle UI став меншим у ключових вузлах (`BattleMap` 436 → 372, `MapStage` 408 → 318), сирих контролів 0 по всьому UI.
- Тести wfrp ростуть швидше за код (тест/код LOC 1.14 → 1.21), composition-тест є в усіх 12 теках баз і модулів.
- 0 циклів, 0 імпортів `@/systems/*` з ядра, 0 `as any` при +200k рядків.

## 6. Достовірність і межі

- Оцінки зрізів ставили різні проходи; база для частини рядків зібрана з кількох старих зрізів, тому дельти в межах ±0.5 читати як «без змін».
- Довжини функцій: AST у F1, F2, S2; regex-евристика в S1, S3–S7 (завищує у файлах з кількома top-level `const`, вкладені замикання рахує окремо). Числа для вузлів із §3 пп. 9–13 оркестратор звірив за рядками файлів.
- Клони: власні сканери з різними вікнами (7, 10, 12 рядків), не jscpd; це нижня межа, порівняння 38 → 7 наближене.
- Не перевірено: чи зелені ratchet-тести, tsc і повний набір тестів на HEAD; досяжність п.1 у wfrp-кампанії та поведінка `next-intl` при незавантаженому namespace; вплив `BattleSceneContext` на ре-рендери; покриття нових тек (`plan/`, `dm-tools/`, `counter/`, `map-art/`); реальне вимкнення модулів у браузері.
- Поза обсягом: безпека, тести й покриття, MCP, продуктивність, прод-дані. Їхні оцінки з 2026-11-18 лишаються без оновлення.
- grep-лічильники «слів» систем у ядрі (career, fortune, d20, legendary тощо) включають коментарі й нейтральні вживання; це верхня межа.

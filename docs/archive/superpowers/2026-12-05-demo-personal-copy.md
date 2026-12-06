# Демо як персональна копія — план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** кожен користувач отримує власну редаговану копію демо-кампанії (він — DM) з кнопкою «Повернути до оригіналу»; демо-гілки (`isDemo` тощо) зникають з коду.

**Architecture:** копія — звичайна кампанія (`kind=campaign`) з `demoOwnerId`; будується ліниво при першому вході наявним сідом, винесеним зі `scripts/` у `lib/server/demo/seed/` і параметризованим за `campaignId` (id = функція від `campaignId`). Скидання = перебудова тим самим кодом. Після цього доступ перестає знати про роль `demo`: `requireCampaignDM` працює для копії як для будь-якої кампанії.

**Tech Stack:** Next.js 16 App Router, Prisma 6 + Postgres (pooler 6543), TanStack Query, react-joyride v3 (тури), vitest, next-intl (uk/en).

**Spec:** `docs/superpowers/specs/2026-12-05-demo-personal-copy-design.md`

## Global Constraints

- Міграції лише expand-only; нова таблиця потребує `ENABLE ROW LEVEL SECURITY` (тут нових таблиць немає — `migrations-rls` тест має лишитись зеленим). Не видаляти колонки (`battle_scenes.ownerUserId/sourceBattleId` лишаються невикористаними).
- Шарування: `route.ts` тонкий → `lib/api/<domain>.ts` → `lib/hooks/<domain>/` (барель `index.ts`, ключі у `keys.ts`) → компонент; компоненти й `app/**` не імпортують `@/lib/api/*` і не викликають `fetch`.
- `lib/utils` не імпортує `lib/server`; `lib/server` не імпортує `scripts/`. Скрипти (`tsx`) імпортують `@/lib/server/demo/*`.
- Помилки API — `{ error, issues? }` з українськими текстами у `lib/constants/api-errors.ts`; сесія через `requireAuth`/`requireCampaignAccess`/`requireDM`.
- Новий код — англійські ідентифікатори й коментарі (мінімум коментарів; Cyrillic-comments ratchet); тексти UI лише через `messages/{uk,en}/*.json`, обидві мови.
- Ядро не називає систему/модуль (`ratchets/system-literals-exempt.json` лише зменшується).
- Egress: картинки/аудіо демо лишаються спільними посиланнями, не копіюються.
- Файли ≤ ліміту `ratchets/file-size-exempt.json`: сід (1105 рядків) при перенесенні розбити за доменами.
- Тести: у кроках — лише один файл (`pnpm test:run <file>`); повний `pnpm test:run` — один раз у Task 10. Lint: `pnpm exec eslint --fix <touched files>`.
- Мова: док-и й повідомлення користувачу — українською.

## Review Focus

1. Два одночасні перші входи (дві вкладки) → одна копія, друга вкладка чекає готовності, а не будує дубль (`demoOwnerId @unique`, `P2002`).
2. Збірка перервалась (таймаут/рестарт) → кампанія лишається `status=provisioning`; наступний вхід перебудовує її, а не показує напівпорожню копію.
3. Користувач видалив/змінив майже все (маркери, героїв, бої) → тур пропускає відсутні якорі, «Скинути» відновлює все; `id` після скидання ті самі, тож закладки й відкриті вкладки не ламаються.
4. Ізоляція й безпека: чужу копію не відкрити (редірект), копію не можна експортувати/опублікувати як шаблон, AI-токени/AI-чат/запрошення недоступні **на сервері**, а не лише в UI.
5. Видалення акаунта й застарілі копії: `delete-account` не лишає копію; cron видаляє копії без активності >30 днів і не чіпає активні.

---

### Task 0: Вимір вартості однієї копії (gate)

**Files:** `scripts/demo/measure-demo-copy.ts` (тимчасовий, у коміт не йде); результат — рядок у цьому плані (нижче).

- [ ] **Step 1:** Підняти локальну БД (Docker, див. memory `project-infra`), запустити наявний `pnpm seed:example-demo <userId>` із таймером; до/після зняти `SELECT relname, n_live_tup` та `pg_total_relation_size` для таблиць кампанії (`campaigns`, `spells`, `units`, `races`, `classes`, `feats`, `artifacts`, `characters`, `world_*`, `scenario_*`, `battle_scenes`, …).
- [ ] **Step 2:** Порахувати: рядків на копію, МБ на копію, секунд (локально; прод через pooler ≈ ×2–3).
- [ ] **Step 3:** Вирішальне правило. Якщо **≤ 3 000 рядків, ≤ 5 МБ, ≤ 20 с** — Task 2 копіює SRD-бібліотеки як зараз (`copySrdLibraries`). Інакше — Task 2 копіює лише записи, на які посилається демо (герої, юніти боїв, заклинання Ranger, артефакти), а решта SRD доступна через довідник (`compendium`); про це повідомити власнику до продовження.
- [ ] **Step 4:** Записати числа й обране рішення тут: `Результат Task 0: …` і закомітити лише оновлення плану.

Результат Task 0: одна копія демо = 153 рядки, ≈0,5 МБ (з індексами), 3,4 с локально (прод через pooler ≈7–10 с); верхня межа повної SRD-бібліотеки ≈1,2k рядків, ≈2,5 МБ. Усе в межах порогу (≤3000 / ≤5 МБ / ≤20 с) — Task 2 копіює SRD-бібліотеки як зараз (`copySrdLibraries`), без підмножини. Звіт: .superpowers/sdd/2026-12-05-demo-personal-copy/task-0-report.md

---

### Task 1: Поля, константи, міграція

**Files:**
- Modify: `prisma/schema/core.prisma` (model `Campaign`): `demoOwnerId String? @unique`, `demoSeenAt DateTime?`, relation на `User` з `onDelete: Cascade` (копія зникає з акаунтом).
- Create: `prisma/migrations/20261205000000_demo_copy/migration.sql` (`ALTER TABLE ... ADD COLUMN`, `CREATE UNIQUE INDEX`, FK).
- Modify: `lib/constants/campaigns.ts`: `export const DEMO_PROVISIONING_STATUS = 'provisioning'`; `export const isDemoCopy = (c: { demoOwnerId?: string | null }) => !!c.demoOwnerId`.
- Test: `lib/constants/__tests__/campaigns.test.ts` (додати кейси).

**Interfaces:** Produces `isDemoCopy`, `DEMO_PROVISIONING_STATUS`, колонки `demoOwnerId`, `demoSeenAt`.

- [ ] **Step 1:** Тест `isDemoCopy({demoOwnerId:'u'})===true`, `({demoOwnerId:null})===false`, `({})===false`. Run → FAIL.
- [ ] **Step 2:** Додати константи; тест PASS.
- [ ] **Step 3:** Схема + SQL міграції; `pnpm exec prisma migrate dev --name demo_copy` локально, звірити, що згенерований SQL = лише ADD COLUMN/INDEX/FK; `pnpm exec prisma generate`.
- [ ] **Step 4:** `pnpm test:run lib/__tests__/migrations-rls.test.ts`. Commit `feat(demo): campaign demoOwnerId columns`.

---

### Task 2: Сід → `lib/server/demo/seed/`, id від `campaignId`

**Files:**
- Create: `lib/server/demo/seed/{ids,libraries,heroes,world,scenario,battles,extras,build}.ts` (розбиття існуючого `seed()` за доменами: бібліотеки SRD, герої, світ+сесія+слід, сценарій+згадки+колоди, бої, квести/артефакти/треки).
- Move: `scripts/seed/demo-heroes.ts`, `scripts/seed/demo-seed-lib.ts` → `lib/server/demo/seed/` (git mv; оновити імпорти й їхні тести з `scripts/seed/__tests__`).
- Modify: `data/example-demo-content.ts` — `DEMO_IDS` const → `export function demoIds(campaignId: string): DemoIds` (та сама форма, значення `${campaignId}:${suffix}`); `DemoIds` = `ReturnType`. `data/example-demo-extra.ts` — відповідно.
- Modify: `scripts/seed/seed-example-demo.ts` → тонка обгортка: перевірки `assertSeedTarget`/`--allow-remote`, далі `ensureDemoCopy(userId)` + `resetDemoCopy` (залежність від Task 3; до Task 3 лишити тимчасово виклик `buildDemoCampaign`).
- Test: `lib/server/demo/seed/__tests__/ids.test.ts`, перенесені тести героїв (`pendingCount === 0`).

**Interfaces:**
- Produces: `demoIds(campaignId): DemoIds`; `buildDemoCampaign(args: { campaignId: string; userId: string }): Promise<void>` — виконує все після створення оболонки кампанії: `copySrdLibraries` (або підмножина за Task 0), транзакція `deleteMany → create` (як у поточному `seed()`), виставляє `mapLibraryEnabled: false`, `rules`, `maxLevel: 20`, `allowPlayerEdit: false`; **не** створює й не змінює `kind`/`demoOwnerId`.
- Consumes: Task 0 рішення; `exportCampaign`, `importContent`-шлях із поточного сіда без змін.

- [ ] **Step 1:** Тест `ids.test.ts`: `demoIds('a')` детермінований; множини значень `demoIds('a')` і `demoIds('b')` не перетинаються; жоден id не дорівнює колишньому `example-demo-5e`-значенню.
- [ ] **Step 2:** Реалізувати `demoIds` (рекурсивна мапа форми старого `DEMO_IDS`); PASS.
- [ ] **Step 3:** `git mv` + розбиття `seed()` на модулі; видалити з сіда `otherDemoCampaigns` guard і `upsert` кампанії (їх обов'язок — Task 3); усі `DEMO_IDS.x` → `ids.x` через параметр.
- [ ] **Step 4:** Перенесені тести героїв зелені: `pnpm test:run lib/server/demo/seed`.
- [ ] **Step 5:** Ручна перевірка на локальній БД: створити кампанію вручну (kind=campaign) з користувачем-DM і прогнати `buildDemoCampaign` двічі (ідемпотентність) і для двох різних кампаній (id не конфліктують). Зафіксувати час.
- [ ] **Step 6:** eslint + `pnpm cycles`; commit `refactor(demo): move seed into lib/server/demo with per-campaign ids`.

---

### Task 3: Сервіс копій

**Files:**
- Create: `lib/server/demo/service.ts`, `lib/server/demo/errors.ts`, `lib/server/demo/index.ts` (барель).
- Test: `lib/server/demo/__tests__/service.test.ts` (isolated, `vi.mock('@/lib/db')`).

**Interfaces:**
```ts
ensureDemoCopy(userId: string): Promise<{ campaignId: string }>
resetDemoCopy(args: { campaignId: string; userId: string }): Promise<void>   // throws DemoCopyForbiddenError
touchDemoCopy(campaignId: string): Promise<void>      // оновлює demoSeenAt не частіше разу на добу
cleanupStaleDemoCopies(now?: Date, maxIdleDays?: number): Promise<{ deleted: number }>  // 30 за замовчуванням
```
- `ensureDemoCopy`: знайти `campaign where demoOwnerId = userId`; `ready` (status ≠ provisioning) → повернути; інакше створити оболонку тим самим шляхом, що створення кампанії DM (знайти сервіс: `grep -rn "campaignMember.create\|createCampaign" lib/server/campaigns`; **перевикористати**, не дублювати) з `demoOwnerId`, `status: provisioning`, `inviteCode` випадковий, `locale`, членство DM → `buildDemoCampaign` → `status: active`. `P2002` на `demoOwnerId` → завантажити існуючу й чекати готовності (опит раз на 1 с до 30 с). `provisioning` старше 120 с → перебудувати.
- `resetDemoCopy`: перевірити `demoOwnerId === userId` (інакше `DemoCopyForbiddenError`), `status → provisioning`, `buildDemoCampaign`, `status → active`.
- `cleanupStaleDemoCopies`: кампанії з `demoOwnerId != null` і `demoSeenAt < now − maxIdleDays` (або `null` і `createdAt` старше) — видалити тим самим сервісом, що й «видалити кампанію» DM (знайти: `grep -rn "campaign.delete" lib/server`).

- [ ] **Step 1:** Написати тести: (a) новий користувач → створено оболонку + build викликано один раз; (b) існуюча готова копія → build не викликається; (c) `P2002` → повертається існуюча після очікування (fake timers); (d) `provisioning` старіше 120 с → build викликається; (e) reset чужою → `DemoCopyForbiddenError`, build не викликається; (f) cleanup: обирає лише застарілі, не чіпає свіжі й не-демо; (g) `touchDemoCopy` не пише, якщо `demoSeenAt` свіжіший за добу. Run → FAIL.
- [ ] **Step 2:** Реалізувати до PASS.
- [ ] **Step 3:** Перевірити, що ліміти кількості кампаній на користувача (якщо є: `grep -rn "maxCampaigns\|MAX_CAMPAIGNS" lib`) не рахують демо-копію.
- [ ] **Step 4:** Перевірити `lib/server/account/delete-account.ts`: тест, що копія видаляється разом з акаунтом (каскад FK з Task 1 або явне видалення). Commit `feat(demo): demo copy service`.

---

### Task 4: Вхід у демо, API скидання, клієнтські шари

**Files:**
- Create: `app/(app)/demo/route.ts` (GET: `requireAuth` → `ensureDemoCopy` → redirect `/campaigns/<id>`; помилка → `/campaigns?notice=demoFailed`).
- Create: `app/api/campaigns/[id]/demo/reset/route.ts` + `reset-handler.ts` (POST; `requireDM`; відмова, якщо `!isDemoCopy(campaign)`; делегує `resetDemoCopy`).
- Create: `lib/api/demo.ts` (`resetDemo(campaignId)`), `lib/hooks/demo/{index,useResetDemo}.ts` (мутація; після успіху — `queryClient.clear()` + `router.refresh()`), `types/demo.ts` за потреби.
- Modify: `app/(app)/campaigns/page.tsx` + джерело `demoCampaign` (`grep -rn demoCampaign lib app components`): картка демо веде на `/demo`, текст «Продовжити демо», якщо копія вже є; спільний пошук `kind=demo` прибрати. `lib/utils/campaigns/notice.ts` + `messages/{uk,en}` — ключ `demoFailed`.
- Modify: усі посилання на спільне демо (`grep -rn "example-demo-5e" app components lib messages`) → `/demo`.
- Test: `app/api/campaigns/[id]/demo/reset/__tests__/route.test.ts`, `app/(app)/demo/__tests__/route.test.ts`.

- [ ] **Step 1:** Тести: reset без сесії 401, не-DM 403, не-копія 404/400, власник 200 і `resetDemoCopy` викликано; `/demo` без сесії → логін-редірект, з сесією → redirect на копію, збій сервісу → notice.
- [ ] **Step 2:** Реалізувати; PASS. Зауваження: у тестах `vi.mock('@/lib/utils/api/api-auth')` має містити всі використані експорти (відомий борг: частина старих моків без `requireCampaignDMOrDemoAccess`).
- [ ] **Step 3:** eslint (слід за ESLint-правилами шарів). Commit `feat(demo): /demo entry and reset API`.

---

### Task 5: Банер, кнопка скидання, layout

**Files:**
- Create: `components/campaigns/demo/DemoBanner.tsx` (клієнтський; кнопка з `data-tour="demo.reset"`, діалог підтвердження — взяти наявний confirm-компонент: `grep -rln "ConfirmDialog" components/ui components/common`), `components/campaigns/demo/index.ts`.
- Modify: `app/(app)/campaigns/[id]/layout.tsx`: `isDemoKind(campaign?.kind)` → `isDemoCopy(campaign)`; рендерить `DemoBanner` і `DemoTourCoordinator`; фоновий `touchDemoCopy`; `NotificationsHost` не показувати для копії (як зараз для demo).
- Modify: `messages/{uk,en}/onboarding.json` → `demoTours.banner.*` (текст, кнопка, діалог «усі ваші зміни буде втрачено», успіх, помилка); `lib/onboarding/whats-new.ts` + `whatsNew.demoSandbox.*` в обох мовах (за правилом проєкту).
- Test: `components/campaigns/demo/__tests__/DemoBanner.test.tsx` (`// @vitest-environment happy-dom`).

- [ ] **Step 1:** Тест: клік «Повернути» → діалог; підтвердження → `useResetDemo` мутація викликана; скасування → ні; під час pending кнопка неактивна. FAIL → реалізувати → PASS.
- [ ] **Step 2:** `pnpm test:run lib/onboarding` (тести реєстру «що нового»/ключів). Commit `feat(demo): sandbox banner with reset`.

---

### Task 6: Обмеження копії на сервері

**Files (знайти grep-ом, зафіксувати у PR):**
- `lib/server/campaigns/join-campaign.ts`: `isDemoKind` → `isDemoCopy` (запрошення в копію відхиляються).
- `lib/ai/api-tokens.ts`: токени для копії не створюються й не приймаються; прибрати demo-гілку `scopes`.
- AI-чат/асистент/MCP: знайти центральний гейт (`grep -rn "aiEnabled\|requireAi\|AI_" app/api/campaigns lib/server/ai lib/server/assistant -l`); для копії → 403 з новою константою `API_ERRORS.DEMO_FEATURE_DISABLED` (українською, `lib/constants/api-errors.ts`).
- Експорт/публікація шаблону: `lib/server/templates/{export-campaign,publish-service}.ts` — відмова для копії.
- Тести поруч у `__tests__/` кожного змінюваного модуля.

- [ ] **Step 1:** Для кожного пункту — падаючий тест «copy → відмова / звичайна кампанія → працює». Run → FAIL.
- [ ] **Step 2:** Реалізувати мінімальні гарди; PASS. Commit `feat(demo): server-side limits for demo copies`.

---

### Task 7: Прибрати демо-гілки (пакетами)

Принцип: копія для коду — звичайна кампанія з DM. Кожен підпакет — окремий коміт; після підпакета `pnpm test:related <змінені файли>`.

**7a. Доступ.** `lib/server/campaigns/access.ts` (прибрати гілку `role: 'demo'`, `isDemo` у поверненнях, `requireCampaignDMOrDemo`), `lib/utils/api/api-auth.ts` (`allowDemo`, `scope 'demo-read'`, `requireCampaignDMOrDemoAccess`, `isDemo`), `lib/utils/api/as-dm.ts` (`allowDemoRead`, `withDMOrDemo`), `lib/utils/api/actor.ts`, `lib/test/fake-api-auth.ts`. Усі виклики `requireCampaignDMOrDemo*` (66) → `requireCampaignDM*` (`sed` + ручна перевірка); `withDMOrDemo` → `withDM`.
**7b. Світ.** `lib/server/world/{view,trail,travel}-handlers.ts` (`allowDemo`, `access.isDemo ||`), `lib/utils/world/player-view.ts` (`isDemo` → прибрати), `lib/server/assistant/actions/world-service/prepare.ts`.
**7c. Сторінки й клієнти.** усі `app/(app)/campaigns/[id]/**` зі списку `grep -rlE "isDemo|requireCampaignDMOrDemo" app` (dm/*, journal, acquaintances, battles, character, scenario `page-client`), `app/api/campaigns/[id]/scenario/*-handler.ts`, `lib/server/{scenario/read-scenario,characters/*}`; пропси `readOnly={isDemo}` у клієнтах прибрати.
**7d. Бої.** видалити `lib/server/battles/demo-copy.ts`, `resolveDemoBattleId` у `http.ts`, `store/load-battle.ts`, `record-operation.ts`, `read-battle.ts`; у cron-маршруті `app/api/cron/assistant-cleanup/route.ts` замінити `cleanupDemoBattleCopies` на `cleanupStaleDemoCopies` (додати в JSON-відповідь); тест маршруту оновити.
**7e. Дашборд.** `lib/server/campaigns/load-campaign-page.ts`, `app/(app)/campaigns/[id]/page.tsx` (звичайний DM-дашборд; `DemoTourMenu` лише за `isDemoCopy`; плитка «світ» з `heroItems` повертається, посилання `CampaignWorldPreview` на `/dm/world` тепер коректне), `components/campaigns/dashboard/{DashboardHero,DashboardNotices,DashboardGroups}.tsx`, `lib/constants/campaign-dashboard.ts`, `lib/utils/campaigns/game-navigation.ts`, `components/acquaintances/AcquaintanceCard.tsx`, повідомлення `demoReadOnly` (константа, `notice.ts`, `messages`).
**7f. Ratchet.**
- Create: `ratchets/demo-branches-exempt.json` (`{ file: count }`), `lib/__tests__/demo-branches.test.ts` (за зразком `lib/__tests__/clamp-inline-baseline.test.ts`; шаблон `\b(isDemo|isDemoKind|allowDemo\w*|\w*DemoAccess|requireCampaignDMOrDemo\w*|resolveDemoBattleId|demoReadOnly)\b` у `lib app components` без `__tests__`; кількість у файлі ≤ записаної), додати файл у `RATCHET_TESTS` (`vitest.projects.ts`); `--write` відмовляє у зростанні (як інші ratchets).
- Початковий exempt — лише дозволені залишки зі спеку (сервіс копій, гарди Task 6, layout/banner). Мета: `isDemo`/`allowDemo`/`DemoAccess`/`requireCampaignDMOrDemo` = 0.

- [ ] **Step 1 (кожен підпакет):** змінити код; оновити існуючі тести, що мокають видалені експорти; `pnpm exec eslint --fix <файли>`; `pnpm test:related <файли>`; `pnpm cycles`.
- [ ] **Step 2 (7f):** тест ratchet спершу падає (є незаявлені збіги) → заповнити exempt реальним залишком → PASS; `pnpm test:ratchets`.
- [ ] **Step 3:** `grep -rcE "isDemo\b|allowDemo|DemoAccess|requireCampaignDMOrDemo" lib app components` — звітувати кількість до/після (було: 73 файли, ~280 згадок). Commit по підпакету.

---

### Task 8: Тури під копію

**Files:** `lib/onboarding/demo-tours.ts`, `components/onboarding/{DemoTourCoordinator,DemoTourRunner}.tsx`, `messages/{uk,en}/onboarding.json` (`demoTours.*`), `lib/onboarding/__tests__/demo-tours.test.ts`.

- [ ] **Step 1:** Тест у координаторі/раннері: ціль кроку так і не з'явилась за таймаут → крок пропускається, тур переходить далі (не зависає). Якщо поведінка вже є — тест фіксує її; якщо ні — реалізувати.
- [ ] **Step 2:** Знайти в `messages/*/onboarding.json` кроки із формулюваннями «лише перегляд/read-only/тільки DM» (`grep -n` по `demoTours`), переписати на «спробуйте самі» в обох мовах; крок бою «натисніть Скинути» замінити на природне завершення.
- [ ] **Step 3:** Дашборд-тур: додати останній крок із якорем `demo.reset` (placement нижче/збоку; висота < `innerHeight − 220`).
- [ ] **Step 4:** Тур світу: DM перенаправляється з `/world` на `/dm/world` (`app/(app)/campaigns/[id]/world/page.tsx`) — звірити `route`/`routeFromTarget` і якорі `world.bubble`, `world.notes`, `world.more`, `world.places` у редакторі `/dm/world`; відсутні — додати `data-tour` у відповідні компоненти редактора. Так само звірити якорі решти турів (сценарій, показ, музика, бібліотеки, бій), що раніше були на read-only-версіях сторінок.
- [ ] **Step 5:** `pnpm test:run lib/onboarding/__tests__/demo-tours.test.ts` (унікальність, парність uk/en, відсутність сиріт). Commit `feat(demo): tours for editable copy`.

---

### Task 9: Виведення старого спільного демо (після деплою, лише за «так» власника)

**Files:** `scripts/demo/retire-shared-demo.ts`; потім окремий коміт: видалення `CampaignKind.DEMO`, `isDemoKind`, залишків `kind=demo`.

- [ ] **Step 1:** Скрипт видаляє кампанію `example-demo-5e` (і приватні копії боїв у ній) з тими самими запобіжниками, що й сід (`--allow-remote --expected-host`, `assertSeedTarget`); `--dry-run` показує, що буде видалено (кількості).
- [ ] **Step 2:** **Не запускати на проді без явного «так» власника** (незворотно). Локально — dry-run + реальний запуск.
- [ ] **Step 3:** Після підтвердженого запуску — видалити `CampaignKind.DEMO`/`isDemoKind`, оновити тести; ratchet не росте. Commit `chore(demo): retire shared demo kind`.

---

### Task 10: Документація й правила гілки

- [ ] **Step 1:** `docs/architecture/onboarding.md` (секція «Демо-тури»): нова модель (копія, `/demo`, скидання, cron, обмеження), оновлений склад сіда (`lib/server/demo/seed`), прибрати згадки ролі `demo`/read-only/приватних копій боїв; `docs/architecture/world-map.md` (рядок про демо-тур); `docs/STATUS.md` — запис про цю роботу.
- [ ] **Step 2:** `/simplify` по diff гілки (1–2 агенти).
- [ ] **Step 3:** Повний `pnpm test:run` (один раз); якщо червоні бюджети i18n route scopes — **не піднімати мовчки**, повідомити власнику (раніше піднімались лише за його згодою).
- [ ] **Step 4:** `git mv` спеку й план у `docs/archive/superpowers/` у merge-коміті. Commit `docs(demo): architecture and status`.

---

### Task 11: Живе приймання (за глобальним правилом)

- [ ] **Step 1:** Задеплоїти прев'ю гілки; якщо недоступне — зібрати `pnpm build && next start` локально на Docker-БД (memory: live-runs лише `next start`, через підагента Sonnet) і **прямо написати, що стейдж не перевірено**.
- [ ] **Step 2 (браузер, свіжий тестовий акаунт з memory `reference-test-accounts`):** вхід у `/demo` → копія з'явилась за ≤ 20 с; відкрити **всі** DM-розділи (світ `/dm/world`, сценарій, показ, юніти, заклинання, бої, музика, правила, граф, герої); відредагувати кілька речей у кожному; пройти всі 7 турів на редагованій копії (особливо світ і бій); «Повернути до оригіналу» → зміни зникли, URL-и ті самі; другий акаунт не бачить змін першого й не відкриває чужий `/campaigns/<id>`; дві вкладки першого входу → одна копія; AI/запрошення відмовляють.
- [ ] **Step 3:** Звіт власнику: що пройдено, що ні, час створення копії, чи вимагається коригування кроків турів. Лише після цього «готово».

---

## Self-review (спек → задачі)

- Модель, колонки, життєвий цикл, одна копія → T1, T3. Один код для створення й скидання → T2, T3. Кнопка скидання → T4, T5. Обмеження (AI/токени/join/шаблон) → T6. Вимога «прибрати хардкоди» + ratchet → T7. Тур (скидання, hands-on, пропуск якорів, світ) → T8. Карта світу → T7e + T8 step 4 + T11. Очищення → T3 + T7d. Легасі-демо → T9. Ризики (розмір транзакції/вартість) → T0 gate; конкурентність → T3 (c); акаунт → T3 step 4. Перевірка на стейджі → T11. Gaps: немає.
- Типи узгоджені: `demoIds`, `buildDemoCampaign`, `ensureDemoCopy`, `resetDemoCopy`, `touchDemoCopy`, `cleanupStaleDemoCopies`, `isDemoCopy`, `DEMO_PROVISIONING_STATUS` — однакові в усіх задачах.

## Виконання (оцінка вартості)

Рекомендовані пакети на одного імплементера (Sonnet): `[T0]`, `[T1+T2]`, `[T3+T4]`, `[T5+T6]`, `[T7a–c]`, `[T7d–f+T8]`, `[T10]`; T11 — окремий агент Sonnet у браузері; один фінальний рев'ю Opus по всій гілці (без рев'ю на кожну задачу). ≈ 8 диспатчів Sonnet + 1 Opus; перед стартом перевірте `/usage`. T9 — лише після вашого «так».

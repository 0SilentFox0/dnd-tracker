# C. Профіль юніта: лор, факти, галерея — план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** на сторінці юніта DM читає й редагує на місці лор, факти (теги, поля, текст) і галерею; дані в окремій таблиці `unit_profiles` з версією й 409, профіль переноситься при копіюванні контенту, імпорті бандла й публікації шаблону (шарові кампанії бачать опубліковані профілі), прибирається при видаленні юніта, а осиротілі файли зображень прибирає cron; редактори сторінки локації стають спільними.

**Architecture:** Expand-only міграція створює `unit_profiles` (RLS). Сервер: Zod-схема + `profile-store` (порожній профіль без рядка, створення при першому збереженні, оптимістична версія) + тонкий `route.ts`. Клієнт: `lib/api/unit-profile.ts` → `useUnitProfile` + `useUnitProfileDraft` на узагальненому `useVersionedDraft` (виноситься з `useLocationPageDraft`). Редактори `components/world/location/*` переїжджають у новий доменний шар `components/rich-page/` (пропсами отримують завантаження зображень), локація й юніт їх споживають. Бандл (`exportCampaign`/`importBundle`/план копіювання) несе `unitProfiles`. Публікація шаблону пише версійні рядки в `unit_profiles_base` (`validFrom`/`validTo`, як інші `*_base`), а стор профілю шарової кампанії читає базовий рядок на її `baseVersion`, якщо локального немає (copy-on-write при першому збереженні). Cron прибирає файли `unit-profile` без посилань.

**Tech Stack:** Prisma 6 + PostgreSQL (Supabase), Next.js 16 route handlers, Zod, TanStack Query, TipTap (наявний `RichTextEditor`), next-intl, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-unit-spell-inner-pages-design.md` (розділ «C», «Крос-вимоги», «Ризики» 1 і 3). Залежить від A і B (та сама гілка).

## Global Constraints

- **БД:** міграції лише expand-only; кожен `CREATE TABLE` разом з `ALTER TABLE … ENABLE ROW LEVEL SECURITY` (`prisma/__tests__/migrations-rls.test.ts`); застосовуються лише production-білдом з `main` — до мерджу C перевіряється на локальній Docker-БД (`pnpm db:local`); з авто-згенерованого SQL видаляти 14 відомих drift-інструкцій (`.claude/rules/db-deploy.md`); `prisma` імпортується лише з `@/lib/db`.
- **API:** `route.ts` тонкий — Zod (`parseBody`), `withDM`/`requireDM`, `loadOwned`; помилки `{ error, issues? }` з ключами `lib/constants/api-errors.ts`.
- **DS:** текст ≥ 12px, без `text-[Npx]`; радіуси `rounded-sm/lg/xl`; токени без hex; золото лише за змістом; crimson лише HP/шкода й помилки; клікабельне — kit або `ds-interactive`; секції на плоских панелях.
- **Шари:** компоненти й `app/**` не імпортують `@/lib/api/*`, не роблять `fetch`; логіка в хуках/`lib/utils`; бареля хуків (`@/lib/hooks/units`, `@/lib/hooks/world`, `@/lib/hooks/common`); ключі query в `keys.ts`; UI-шари `ui → hud → common → домен → systems → app` (ESLint `ui-layers/zone`); `lib/utils` не імпортує `lib/server`.
- **i18n:** `uk` + `en`, без кирилиці в коді; новий namespace реєструється в `lib/i18n/core-namespaces.ts`.
- **Egress:** профіль вантажиться лише на сторінці юніта; списки (`getCachedUnits`, `GET /units`) його не торкаються.
- **Коментарі:** мінімальні, англійською.
- **Vitest:** без `vi.mock` → `unit`/`dom`; з `vi.mock`/`process.env` → `isolated` (+ `@/lib/test/install-systems`, якщо читає системи). Інтеграційні тести з реальною БД — за наявним прецедентом `*.integration.test.ts`, якщо локальна БД піднята.
- **Агенти-імплементери:** без повного `pnpm test:run`; `pnpm test:related <files>`/`pnpm test:changed`; eslint по торкнутих файлах/`pnpm lint:dirs --changed`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`; `pnpm cycles` (обов'язково після Task 4); `pnpm test:ratchets`; без `--allow-growth` без згоди власника; не пушити. Повний `pnpm test:run` — один раз у Task 11.

## Review Focus

1. **Конфлікт версій (дві вкладки / DM у двох вікнах):** друге збереження зі старою версією → 409 з `currentVersion`; чернетка переходить у `conflict`, не губить незбережені правки й пропонує «Перезавантажити». Тест — Task 2 (store і handler), Task 3 (хук).
2. **Порожній профіль:** `GET` для юніта без рядка повертає порожній профіль з `version: 0` і нічого не створює; перше збереження з `expectedVersion: 0` створює рядок; паралельне перше збереження → 409 (P2002), а не 500. Тест — Task 2.
3. **Видалення юніта (і всіх юнітів), зокрема в шаровій кампанії:** рядок профілю зникає, повторне створення юніта з тим самим id не бачить старого лору. Тест — Task 2.
4. **Копіювання між кампаніями / імпорт бандла:** профіль переїжджає під новий id юніта; при наступному збереженні в цілі старі URL галереї (сховище кампанії-джерела) не відхиляються, а нові чужі — відхиляються. Тест — Task 2 (перевірка лише нових URL), Task 6 (бандл і план копіювання).
5. **Шарова кампанія з опублікованого шаблону:** бачить профіль версії `baseVersion` (не неопубліковані правки шаблону); перше збереження створює локальний рядок із базовими значеннями + патчем (нічого не губиться); нова публікація без змін профілю не бампить версію; зміна лише профілю — бампить і `latestPublishedVersion` її враховує. Тест — Task 2 (стор), Task 7 (публікація).
6. **Прибирання сиріт `unit-profile`:** файл, на який посилається профіль будь-якої кампанії (зокрема скопійований в іншу кампанію) або `unit_profiles_base`, не видаляється; молодший за `LOCATION_ORPHAN_MIN_AGE_MS` — теж. Тест — Task 8.
7. **Виніс редакторів:** немає циклів імпорту, ESLint-зони чисті, сторінка локації працює як раніше (тести `components/world/location/**`, `lib/hooks/world/location-page/**`). Тест — Task 4 (`pnpm cycles`, `lib/__tests__/ui-layers.test.ts`, наявні тести локації без змін очікувань).

---

## Відхилення від spec

- **Без FK на `units`:** у шаровій кампанії (`baseSourceId`) публічний id юніта — базовий id з `units_base`, рядка в `units` з таким id немає; override має власний cuid. Тому `unit_profiles` має `campaignId` (FK на `campaigns`, `ON DELETE CASCADE`) + `unitId` (публічний id, без FK) і `@@unique([campaignId, unitId])`; очищення при видаленні юніта — явне в `unitsResource.remove/removeAll` (прецедент: `20261121000001_content_base` зняв FK між контентом).
- **Редактори не в `components/common/`:** вони залежать від `components/scenario/*` (`RichTextEditor`, `ScenarioRichText`, `ScenarioBook`), `lib/hooks/scenario` (згадки) і доменних типів, а `common` цього не може імпортувати (`ui-layers.md`). Новий доменний шар `components/rich-page/`; завантаження зображень приходить пропсом, типи — нейтральні `types/rich-page.ts`.
- **Новий namespace `richPage`** (і пакет `richPage` у `PackKey`) для текстів спільних редакторів: інакше сторінка юніта тягнула б увесь `world` (13 КБ).
- **Окремий префікс сховища `unit-profile`:** прибирання сиріт локацій (`sweepOrphanLocationFiles`) видалило б файли юнітів у теці `location`; для `unit-profile` — власний sweep (Task 8), який шукає посилання в усіх `unit_profiles` і `unit_profiles_base`, бо скопійований профіль посилається на сховище кампанії-джерела.
- **Публікація шаблону (не в spec):** нова таблиця `unit_profiles_base` (модель `UnitProfileRelease`: ім'я `UnitProfileBase` зробило б модель автоматично «шаровою» в `layeredModels()`, яка шукає двійника `<Model>Base`). Читання — не через Prisma-розширення шару, а явно в `profile-store` (вікно `validFrom ≤ baseVersion < validTo`, як `validAt`).
- **`useVersionedDraft`:** логіка автозбереження з версією виноситься з `useLocationPageDraft` у спільний хук, а не копіюється.
- **Імпорт:** JSON-імпорт юнітів (`importUnitsIntoCampaign`) не має даних профілю; профіль їде бандлом (`exportCampaign` → `importBundle`): копіювання контенту, клон кампанії, імпорт неопублікованого шаблону; опублікований шаблон — через `unit_profiles_base` (Task 7).
- **Чужі URL після копіювання:** перевірка власності — лише для URL, яких не було в збереженому профілі.
- **What's new:** один запис на всю хвилю (A+B+C) + абзац у статті довідки `dm-units-balance`; нової підказки не додаємо (сторінки відкриваються з наявних списків).

## Файли

| Файл | Дія | Відповідальність |
|---|---|---|
| `prisma/schema/core.prisma`, `prisma/migrations/20270104000000_unit_profiles/migration.sql` | modify/create | моделі `UnitProfile`, `UnitProfileRelease` і міграція |
| `types/rich-page.ts`, `types/unit-profile.ts`, `types/world-location.ts` | create/modify | типи (локація — аліаси) |
| `lib/constants/unit-profile.ts`, `lib/constants/api-errors.ts` | create/modify | ліміти, помилка конфлікту |
| `lib/utils/scenario/rich-doc-images.ts` | create | `richDocImageSrcs` (виноситься з `location-page-handlers.ts`) |
| `lib/server/units/{profile-schema,profile-store,profile-handlers}.ts` | create | сервер |
| `app/api/campaigns/[id]/units/[unitId]/profile/route.ts` | create | GET/PUT |
| `lib/supabase/world-map-storage.ts`, `lib/schemas/world.ts`, `lib/server/world/upload-handler.ts`, `lib/api/world.ts` | modify | завантаження `unitProfile` |
| `lib/server/content/resources/units.ts` | modify | очищення профілів |
| `lib/api/unit-profile.ts`, `lib/hooks/units/{keys,useUnitProfile,useUnitProfileDraft}.ts` | create/modify | клієнт |
| `lib/hooks/common/useVersionedDraft.ts`, `lib/hooks/world/location-page/{useLocationPageDraft,useLocationImageUpload}.ts` | create/modify | спільна чернетка, завантаження |
| `components/rich-page/**` | create (move) | спільні редактори |
| `components/world/location/**` | modify | споживає `rich-page` |
| `components/units/page/profile/{UnitLorePanel,UnitProfileFacts,UnitGalleryPanel,ProfileSectionHeader}.tsx`, `app/.../units/[unitId]/page-client.tsx` | create/modify | інлайн-редагування |
| `lib/server/templates/{bundle,export-campaign,import-bundle}.ts`, `lib/server/templates/unit-profiles.ts`, `lib/server/content/copy/plan.ts` | modify/create | перенос |
| `lib/i18n/{core-namespaces,route-scopes}.ts`, `lib/utils/rules/systems/meta.ts`, `lib/i18n/test/route-budgets.ts`, `messages/{uk,en}/{richPage,world,worldLocation,units,whatsNew,help,errors}.json` | modify/create | i18n |
| `lib/server/templates/publish.ts`, `lib/server/templates/unit-profile-release.ts` | modify/create | публікація профілів у `unit_profiles_base` |
| `lib/server/units/profile-file-sweep.ts`, `app/api/cron/assistant-cleanup/route.ts`, `lib/supabase/world-map-storage.ts` | create/modify | прибирання сиріт `unit-profile` |
| `lib/onboarding/{whats-new.ts,help/dm.ts}` | modify | онбординг |

---

### Task 1: модель, міграція, типи

**Модель:** Sonnet.

**Files:**
- Modify: `prisma/schema/core.prisma` (модель `UnitProfile`, зворотний зв'язок `Campaign.unitProfiles UnitProfile[]`)
- Create: `prisma/migrations/20270104000000_unit_profiles/migration.sql` (перед створенням `ls prisma/migrations | tail -3`: ім'я має сортуватися останнім, інакше взяти наступну дату)
- Create: `types/rich-page.ts`, `types/unit-profile.ts`, `lib/constants/unit-profile.ts`
- Modify: `types/world-location.ts` (`LocationField = PageField`, `LocationFacts = PageFacts` як аліаси)
- Test: `prisma/__tests__/unit-profiles-migration.test.ts`

**Interfaces:**
- Produces:
```prisma
model UnitProfile {
  id         String   @id @default(cuid())
  campaignId String
  // public unit id: a base id in a layered campaign, so no FK to units
  unitId     String
  lore       Json     @default("{\"type\":\"doc\",\"content\":[]}")
  facts      Json     @default("{\"tags\":[],\"fields\":[],\"text\":{\"type\":\"doc\",\"content\":[]}}")
  gallery    Json     @default("[]")
  version    Int      @default(1)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  campaign   Campaign @relation(fields: [campaignId], references: [id], onDelete: Cascade)

  @@unique([campaignId, unitId])
  @@map("unit_profiles")
}

// published template profiles; not named UnitProfileBase: layeredModels() would treat UnitProfile as layered
model UnitProfileRelease {
  sourceCampaignId String
  unitId           String
  lore             Json
  facts            Json
  gallery          Json
  validFrom        Int
  validTo          Int?

  @@id([sourceCampaignId, unitId, validFrom])
  @@index([sourceCampaignId, validFrom, validTo])
  @@map("unit_profiles_base")
}
```
```sql
CREATE TABLE "unit_profiles" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "lore" JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}',
    "facts" JSONB NOT NULL DEFAULT '{"tags":[],"fields":[],"text":{"type":"doc","content":[]}}',
    "gallery" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "unit_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "unit_profiles_campaignId_unitId_key" ON "unit_profiles"("campaignId", "unitId");

ALTER TABLE "unit_profiles" ADD CONSTRAINT "unit_profiles_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "unit_profiles" ENABLE ROW LEVEL SECURITY;

-- no FK on sourceCampaignId, as on the other *_base tables
CREATE TABLE "unit_profiles_base" (
    "sourceCampaignId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "lore" JSONB NOT NULL,
    "facts" JSONB NOT NULL,
    "gallery" JSONB NOT NULL,
    "validFrom" INTEGER NOT NULL,
    "validTo" INTEGER,
    CONSTRAINT "unit_profiles_base_pkey" PRIMARY KEY ("sourceCampaignId", "unitId", "validFrom")
);

CREATE INDEX "unit_profiles_base_sourceCampaignId_validFrom_validTo_idx" ON "unit_profiles_base"("sourceCampaignId", "validFrom", "validTo");

ALTER TABLE "unit_profiles_base" ENABLE ROW LEVEL SECURITY;
```
```ts
// types/rich-page.ts
export interface PageField { key: string; value: string }
export interface PageFacts { tags: string[]; fields: PageField[]; text: RichDoc }
// types/unit-profile.ts
export interface UnitProfile {
    unitId: string;
    lore: RichDoc;
    facts: PageFacts;
    gallery: string[];
    version: number; // 0 = no row yet
}
export type UnitProfileValues = Pick<UnitProfile, 'lore' | 'facts' | 'gallery'>;
export type UnitProfileUpdate = Partial<UnitProfileValues> & { expectedVersion: number };
export interface UnitProfileResponse { profile: UnitProfile; canEdit: boolean }
// lib/constants/unit-profile.ts
export const UNIT_PROFILE_GALLERY_MAX = 12;
export const UNIT_PROFILE_MAX_BYTES = 256 * 1024;
export const UNIT_PROFILE_UPLOAD_PREFIX = 'unit-profile';
```

- [ ] **Step 1: тест міграції** (за зразком `prisma/__tests__/world-enemy-pin-page-migration.test.ts`): SQL містить `CREATE TABLE "unit_profiles"` і `"unit_profiles_base"`, обидва з `ENABLE ROW LEVEL SECURITY`, унікальний індекс `(campaignId, unitId)`, FK лише `unit_profiles` → `campaigns`, немає `DROP`/`ALTER TABLE "units"`; `layeredModels()` не містить `UnitProfile` (тест у `lib/db/__tests__/content-layer.test.ts` або новий).
- [ ] **Step 2:** `pnpm exec prisma generate`; `pnpm exec tsx scripts/db/gen-base-models.ts` — diff `core.prisma` порожній (у `UnitBase` нічого не додається, `UnitProfileRelease` генератор не чіпає).
- [ ] **Step 3:** застосувати на локальній Docker-БД `pnpm exec prisma migrate deploy` (не `migrate dev`: він пропонує reset через відомий drift); `pnpm exec prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema --script` показує лише 14 відомих drift-інструкцій і нічого про `unit_profiles`/`unit_profiles_base`.
- [ ] **Step 4:** `pnpm test:run prisma/__tests__` (migrations-rls, fk-indexes, base-models-parity, новий тест) → PASS; tsc. Коміт `feat(db): unit_profiles and unit_profiles_base tables`.

---

### Task 2: сервер — схема, стор, обробники, маршрут, завантаження, очищення

**Модель:** Sonnet.

**Files:**
- Create: `lib/utils/scenario/rich-doc-images.ts` (`richDocImageSrcs(doc: RichDoc): string[]`, перенесено з `location-page-handlers.ts`, там замінити на імпорт)
- Create: `lib/server/units/profile-schema.ts`, `lib/server/units/profile-store.ts`, `lib/server/units/profile-handlers.ts`
- Create: `app/api/campaigns/[id]/units/[unitId]/profile/route.ts`
- Modify: `lib/constants/api-errors.ts` (`UNIT_PROFILE_CONFLICT: 'errors.unitProfileConflict'`), `messages/{uk,en}/errors.json`
- Modify: `lib/supabase/world-map-storage.ts` (`createUnitProfileUploadTicket`, `ownedUnitProfilePath`), `lib/schemas/world.ts` (`kind: z.enum(['map','location','unitProfile'])`), `lib/server/world/upload-handler.ts` (видача квитка `unitProfile`; discard для `unitProfile` — `ok` без видалення)
- Modify: `lib/server/content/resources/units.ts` (`remove`: `prisma.unitProfile.deleteMany({ where: { campaignId, unitId: existing.id } })`; `removeAll`: `deleteMany({ where: { campaignId } })`)
- Test: `lib/server/units/__tests__/profile-store.test.ts`, `lib/server/units/__tests__/profile-handlers.test.ts`, `lib/utils/scenario/__tests__/rich-doc-images.test.ts`, доповнити тест ресурсу юнітів

**Interfaces:**
- Consumes: `richDocSchemaWith`, `shortImageText` (`lib/schemas/scenario`), `urlField` (`lib/schemas/common`), `LOCATION_TAG_MAX`/`LOCATION_TAGS_MAX`/`LOCATION_FIELD_KEY_MAX`/`LOCATION_FIELD_VALUE_MAX`/`LOCATION_FIELDS_MAX` (`lib/constants/world`), `isHostedOnProjectStorage`, `fromJson`/`jsonContentInput` (`lib/utils/common/json`), `withDM`, `parseBody`, `loadOwned`, `errorResponse`.
- Produces:
```ts
// lib/server/units/profile-schema.ts
const imageOk = (attrs: Record<string, unknown> | undefined) => {
    const { src, alt, caption } = attrs ?? {};

    return typeof src === 'string' && isHostedOnProjectStorage(src) && shortImageText(alt) && shortImageText(caption);
};

const richDoc = richDocSchemaWith(imageOk, 'units.validation.profileImage');

export const updateUnitProfileSchema = z
    .object({
        expectedVersion: z.number().int().min(0),
        lore: richDoc.optional(),
        facts: z
            .object({
                tags: z.array(z.string().trim().min(1).max(LOCATION_TAG_MAX)).max(LOCATION_TAGS_MAX),
                fields: z
                    .array(z.object({
                        key: z.string().trim().min(1).max(LOCATION_FIELD_KEY_MAX),
                        value: z.string().max(LOCATION_FIELD_VALUE_MAX),
                    }))
                    .max(LOCATION_FIELDS_MAX),
                text: richDoc,
            })
            .optional(),
        gallery: z.array(urlField(2048)).max(UNIT_PROFILE_GALLERY_MAX).optional(),
    })
    .refine(
        (b) => JSON.stringify([b.lore, b.facts]).length <= UNIT_PROFILE_MAX_BYTES,
        { message: 'units.validation.profileTooLarge' }
    );
// lib/server/units/profile-store.ts
export const emptyUnitProfile = (unitId: string): UnitProfile;
/** Local row, else (layered campaign) the published base row at its baseVersion, else empty; version 0 = no local row */
export async function readUnitProfile(campaignId: string, unitId: string): Promise<UnitProfile>;
export async function readUnitProfileVersion(campaignId: string, unitId: string): Promise<number>;
/** null on a version mismatch or a concurrent first save */
export async function saveUnitProfile(
    campaignId: string,
    unitId: string,
    expectedVersion: number,
    patch: Partial<UnitProfileValues>
): Promise<UnitProfile | null>;
// lib/server/units/profile-handlers.ts
export function getUnitProfileHandler(campaignId: string, unitId: string): Promise<NextResponse>;
export function putUnitProfileHandler(req: Request, campaignId: string, unitId: string): Promise<NextResponse>;
```
`readUnitProfile`: локальний рядок `(campaignId, unitId)`; якщо його немає і кампанія шарова (`campaign.baseSourceId` + `baseVersion`, читання полів напряму), — `unitProfileRelease.findFirst({ where: { sourceCampaignId: baseSourceId, unitId, validFrom: { lte: baseVersion }, OR: [{ validTo: null }, { validTo: { gt: baseVersion } }] } })` з `version: 0`. `saveUnitProfile` повторює `saveLocationPage`: `expectedVersion === 0` → `create` з `{ ...readUnitProfile(…) значення, ...patch }` (copy-on-write: базові лор/галерея не губляться) (`P2002` → `null`); інакше `updateMany({ where: { campaignId, unitId, version: expectedVersion }, data: { …, version: { increment: 1 } } })`, `count === 0` → `null`. Обробники: `withDM`; юніт перевіряється `loadOwned(prisma.unit.findFirst({ where: { id: unitId, campaignId }, select: { campaignId: true } }), campaignId)` (той самий запит, що `unitsResource.find`, тож шарова кампанія бачить базові юніти); PUT: нові URL (галерея + зображення `lore`/`facts.text`, яких немає в `readUnitProfile`) мають проходити `ownedUnitProfilePath(campaignId, url)`, інакше `400 WORLD_IMAGE_FOREIGN`; `null` зі стору → `409 UNIT_PROFILE_CONFLICT` з `{ currentVersion }`. Відповідь `UnitProfileResponse` з `canEdit: true`. Ключі `units.validation.profileImage`/`profileTooLarge` — у `messages/*/units.json`.

- [ ] **Step 1: тести стору** (фейкова БД `@/lib/test/fake-db` за прецедентом `lib/server/world/__tests__` або інтеграційний з локальною БД):
  - немає рядка → `readUnitProfile` = порожній профіль, `version 0`, рядок не створено;
  - `save(…, 0, { lore })` створює рядок `version 1`; другий `save(…, 0, …)` → `null` (P2002);
  - `save(…, 1, …)` → `version 2`; повтор зі старою `1` → `null`;
  - профілі ізольовані за `campaignId` (той самий `unitId` у двох кампаніях);
  - шарова кампанія (`baseSourceId = t1`, `baseVersion 3`): базові рядки `validFrom 2 validTo 4` і `validFrom 4` → читається перший, `version 0`; `save(…, 0, { gallery })` створює локальний рядок із базовим `lore` і новою галереєю; далі читається локальний;
  - звичайна кампанія не робить запиту до `unitProfileRelease`.
- [ ] **Step 2: тести обробників** (`isolated`, `@/lib/test/fake-api-auth`): не-DM → 403; чужий юніт → 404/403; невалідне тіло → 400 з `issues`; 409 містить `currentVersion`; новий URL галереї з чужої кампанії → 400; URL, що вже був у збереженому профілі (скопійований), → 200; занадто великий `lore` → 400 `profileTooLarge`.
- [ ] **Step 3: очищення:** `unitsResource.remove` видаляє профіль цього юніта й не чіпає профіль іншого; `removeAll` видаляє всі профілі кампанії.
- [ ] **Step 4:** FAIL → реалізація → `pnpm test:related lib/server/units/profile-store.ts lib/server/units/profile-handlers.ts lib/server/content/resources/units.ts lib/server/world/location-page-handlers.ts lib/server/world/upload-handler.ts` → PASS.
- [ ] **Step 5:** eslint, tsc, `pnpm cycles`. Коміт `feat(units): unit profile API`.

---

### Task 3: клієнт — API, `useVersionedDraft`, хуки профілю

**Модель:** Sonnet.

**Files:**
- Create: `lib/api/unit-profile.ts`; Modify: `lib/api/world.ts` (`uploadUnitProfileImage` поруч з `uploadLocationImage`, той самий `uploadWorldImage(…, 'unitProfile')`)
- Create: `lib/hooks/common/useVersionedDraft.ts` (+ експорт), `lib/hooks/units/useUnitProfile.ts`, `lib/hooks/units/useUnitProfileDraft.ts` (+ експорт), Modify: `lib/hooks/units/keys.ts`
- Modify: `lib/hooks/world/location-page/useLocationPageDraft.ts` (тонка обгортка над `useVersionedDraft`, публічний контракт без змін), `lib/hooks/world/location-page/useLocationImageUpload.ts` (параметр `target: 'location' | 'unitProfile' = 'location'`)
- Test: `lib/hooks/common/__tests__/useVersionedDraft.test.tsx`, `lib/hooks/units/__tests__/useUnitProfileDraft.test.tsx`; наявний `lib/hooks/world/location-page/__tests__/useLocationPageDraft.test.tsx` має пройти без змін очікувань

**Interfaces:**
- Produces:
```ts
// lib/api/unit-profile.ts
export const getUnitProfile = (campaignId: string, unitId: string) =>
    campaignGet<UnitProfileResponse>(campaignId, `/units/${unitId}/profile`, { cache: 'no-store' });
export const saveUnitProfile = (campaignId: string, unitId: string, data: UnitProfileUpdate) =>
    campaignPut<UnitProfileResponse>(campaignId, `/units/${unitId}/profile`, data);
// lib/hooks/units/keys.ts — own root, so unit detail invalidation does not refetch the profile
profile: (campaignId: string, unitId: string) => ['unit-profile', campaignId, unitId] as const,
// lib/hooks/common/useVersionedDraft.ts
export type DraftState = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';
export interface DraftStatus { state: DraftState; error: string | null; readOnly: boolean }
export function useVersionedDraft<V extends object, R>(args: {
    initial: { values: V; version: number; readOnly: boolean };
    io: {
        write: (patch: Partial<V> & { expectedVersion: number }) => Promise<R>;
        read: () => Promise<R>;
        valuesOf: (response: R) => V;
        versionOf: (response: R) => number;
        onSaved: (response: R) => void;    // cache write
        onReloaded: (response: R) => void;
    };
    autosaveMs: number;
    text: { notSaved: string; reloadFailed: string };
}): {
    values: V;
    edit: (patch: Partial<V>) => void;
    status: DraftStatus;
    actions: { flush: () => Promise<boolean>; reload: () => Promise<void> };
};
// lib/hooks/units
export function useUnitProfile(campaignId: string, unitId: string): UseQueryResult<UnitProfileResponse>;
export function useUnitProfileDraft(args: {
    campaignId: string;
    unitId: string;
    response: UnitProfileResponse;
}): ReturnType<typeof useVersionedDraft<UnitProfileValues, UnitProfileResponse>>;
```
Поведінка `useVersionedDraft` — дослівно нинішня `useLocationPageDraft`: debounce `autosaveMs`, черга (`inFlight`), `409` → `conflict` без автозбереження, `400/413` → повідомлення сервера, інше → `text.notSaved`, `reload` скидає `pending`, `beforeunload` попереджає, unmount флашить. Перенести код, а не переписувати. `useUnitProfileDraft` бере `autosaveMs = LOCATION_AUTOSAVE_MS`, тексти — `richPage.draft.*` (Task 4 додає namespace; до того — тимчасово `world.location.draft`, у Task 4 переключити).

- [ ] **Step 1: тести.** `useVersionedDraft` (fake timers): `edit` → `dirty` → після `autosaveMs` один `write` з `expectedVersion`; дві правки за вікно → один `write` зі злитим патчем; `write` кидає `ApiError(409)` → `conflict`, правки лишаються в `values`, наступні `edit` не пишуть; `reload` → `saved`, `values` зі свіжої відповіді; `ApiError(400, 'msg')` → `error` з `msg`; `readOnly` → `edit` нічого не робить. `useUnitProfileDraft`: після успіху кеш `unitKeys.profile` містить нову версію.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related lib/hooks/common/useVersionedDraft.ts lib/hooks/units/useUnitProfileDraft.ts lib/hooks/world/location-page/useLocationPageDraft.ts lib/hooks/world/location-page/useLocationImageUpload.ts` → PASS (тести локації без правок очікувань).
- [ ] **Step 3:** eslint, tsc, `pnpm cycles`. Коміт `feat(units): profile hooks on a shared versioned draft`.

---

### Task 4: виніс редакторів у `components/rich-page/` + namespace `richPage`

**Модель:** Sonnet; якщо після двох спроб лишаються цикли або порушення `ui-layers/zone` — ескалація на Opus.

**Files (переміщення `git mv`, потім перейменування експортів):**

| Було (`components/world/location/`) | Стало (`components/rich-page/`) |
|---|---|
| `LocationRichText.tsx` | `RichPageText.tsx` |
| `LocationRichEditor.tsx` | `RichPageEditor.tsx` |
| `LocationEditorToolbar.tsx` | `RichPageToolbar.tsx` |
| `LocationBook.tsx`, `location-page.css` | `RichPageBook.tsx`, `rich-page.css` |
| `LocationGallery.tsx` | `RichPageGallery.tsx` |
| `LocationSaveStatus.tsx` | `DraftSaveStatus.tsx` |
| `split-heading.ts` | `split-heading.ts` |
| `table/*` (8 файлів) | `table/*` (`location-table.ts` → `page-table.ts`) |
| `facts/LocationFieldsEditor.tsx` | `facts/FactsFieldsEditor.tsx` |
| `__tests__/{LocationEditorToolbar,LocationGallery,split-heading}.test.*`, `table/__tests__/*` | разом із файлами |

Лишаються у світі: `LocationBanner`, `LocationLoreTab`, `LocationPageBody`, `LocationPagePanel`, `LocationTabPanel`, `LocationTabs`, `facts/LocationFactsTab`, `facts/LocationTemplatePicker`, `inside/*`, `types.ts`.
- Create: `components/rich-page/facts/FactsEditor.tsx` (теги `CommaListInput` + `FactsFieldsEditor` + `RichPageEditor` для `text`, без шаблонів); `LocationFactsTab` композує `LocationTemplatePicker` + `FactsEditor`.
- Create: `messages/{uk,en}/richPage.json`; Modify: `messages/{uk,en}/{world,worldLocation}.json` (перенесені ключі видалити лише якщо їх більше ніхто не читає), `lib/i18n/core-namespaces.ts` (`'richPage'` у `CAMPAIGN_NAMESPACES`), `lib/utils/rules/systems/meta.ts` (`PackKey` += `'richPage'`), `lib/i18n/route-scopes.ts` (`PACKS.richPage = ['richPage']`; `[id]/world`, `[id]/dm/world`, `[id]/dm/maps/[mapId]` якщо читає — додати пакет за виводом тесту), `lib/i18n/test/route-budgets.ts`

**Interfaces:**
- Produces (жодного імпорту `@/components/world/*` і `@/lib/hooks/world` усередині `components/rich-page`):
```tsx
export interface ImageUploadPort { upload: (file: File) => Promise<string>; uploading: boolean }
export function RichPageText(props: { doc: RichDoc; campaignId: string }): JSX.Element;
export function RichPageEditor(props: {
    campaignId: string;
    doc: RichDoc;
    image: ImageUploadPort;
    onChange: (doc: RichDoc) => void;
    label?: string;
    lore?: boolean;
}): JSX.Element;
export function RichPageBook(props: { lore?: boolean; children: ReactNode }): JSX.Element;
export function RichPageGallery(props: {
    urls: string[];
    max: number;
    image?: ImageUploadPort; // absent = read-only
    onChange?: (urls: string[]) => void;
}): JSX.Element | null;
export function DraftSaveStatus(props: { status: DraftStatus; reload: () => void }): JSX.Element | null;
export function FactsEditor(props: { campaignId: string; facts: PageFacts; image: ImageUploadPort; onChange: (facts: PageFacts) => void }): JSX.Element;
```
Світ передає `image` з `useLocationImageUpload(campaignId)` (обгортка `(file) => upload(file, 'inline')`), `max = LOCATION_GALLERY_MAX`.

- [ ] **Step 1:** `git mv` файлів і тестів; оновити імпорти в `components/world/**`; `LocationRichEditor`-споживачі передають `image`.
- [ ] **Step 2:** namespace `richPage`: перенести ключі, які читають лише переміщені файли (`world.location.draft.*`, `world.location.editor.*`, `world.location.lore.editorLabel`, `worldLocation.book.*`, `worldLocation.gallery.*`, `worldLocation.table.*`, ключі полів з `worldLocation.facts`), у `richPage.{draft,editor,book,gallery,table,fields}`; `useUnitProfileDraft` і `useLocationPageDraft` переключити на `richPage.draft`.
- [ ] **Step 3: перевірки.** `pnpm cycles` (без нових циклів), `pnpm test:run lib/__tests__/ui-layers.test.ts lib/i18n/__tests__/route-scopes.test.ts lib/i18n/__tests__/scope-size.test.ts lib/i18n/__tests__/parity.test.ts lib/i18n/__tests__/untranslated.test.ts`, `pnpm test:related components/rich-page components/world/location lib/hooks/world/location-page` → PASS без зміни очікувань (лише шляхи й ключі). Бюджети світових маршрутів: ставимо виміряне значення з `scope-size.test.ts` + 0.5 КБ у `route-budgets.ts`, фіксуємо нове значення в повідомленні коміту й `STATUS.md`; власник дозволив, питати не треба (лише ці бюджети маршрутів, не інші ratchet-и).
- [ ] **Step 4:** eslint `pnpm lint:dirs components/rich-page components/world`, tsc, `pnpm test:ratchets` (cyrillic-comments: перенесені файли не мають додати кириличних коментарів; якщо в старих були — перекласти англійською, ratchet лише зменшується). Коміт `refactor(world): shared rich-page editors`.

---

### Task 5: лор, факти, галерея на сторінці юніта

**Модель:** Sonnet.

**Files:**
- Create: `components/units/page/profile/UnitLorePanel.tsx`, `UnitProfileFacts.tsx`, `UnitGalleryPanel.tsx`, `ProfileSectionHeader.tsx`
- Create: `lib/utils/units/profile-lead.ts` (`profileLead(lore: RichDoc): string | null` — перший абзац простим текстом, ≤ 240 символів)
- Modify: `lib/hooks/units/useUnitPage.ts` (повертає `profile: { response, draft }` через `useUnitProfile` + `useUnitProfileDraft`; запит профілю лише тут), `app/(app)/campaigns/[id]/dm/units/[unitId]/page-client.tsx`, `components/units/page/UnitPageHero.tsx` (проп `lead?: string | null`)
- Modify: `lib/i18n/route-scopes.ts` (`[id]/dm/units/[unitId]` += `'richPage'`, `'scenarioTexts'`), `lib/i18n/test/route-budgets.ts`, `messages/{uk,en}/units.json` (`view.profile.{lore,facts,gallery,edit,done,emptyLore,emptyFacts,tags}`)
- Test: `lib/utils/units/__tests__/profile-lead.test.ts`, `components/units/page/profile/__tests__/UnitLorePanel.test.tsx`, доповнити `app/.../units/[unitId]/__tests__/page-client.test.tsx`

**Interfaces:**
- Consumes: `RichPageText`, `RichPageEditor`, `RichPageBook`, `RichPageGallery`, `FactsEditor`, `DraftSaveStatus` (Task 4); `useUnitProfile`, `useUnitProfileDraft` (Task 3); `useLocationImageUpload(campaignId, 'unitProfile')`.
- Produces: `UnitLorePanel({ campaignId, lore, edit })`, `UnitProfileFacts({ campaignId, facts, edit })`, `UnitGalleryPanel({ urls, edit })`, де `edit?: { onChange; image: ImageUploadPort }` (відсутній = лише читання); `ProfileSectionHeader({ title, editing, onToggle })`.

Рішення: кожна панель має кнопку-перемикач «Редагувати» / «Готово» (`HudButton`, `aria-pressed`); у режимі читання — `RichPageBook lore` + `RichPageText`, порожні дані — приглушений рядок `emptyLore`/`emptyFacts` і кнопка; галерея без зображень у режимі читання не рендериться. Один `DraftSaveStatus` під профільними панелями. Lead у hero — `profileLead(values.lore)`, лише якщо не `null`. Поки профіль вантажиться — `LoadingState` у панелях, помилка запиту — `ErrorState` з повтором; бойові панелі (B) рендеряться незалежно.

- [ ] **Step 1: тести.** `profileLead`: порожній doc → `null`; перший абзац після заголовка; обрізання до 240 символів з `…`. `UnitLorePanel`: без `edit` кнопки немає; порожній лор з `edit` → рядок-заглушка й кнопка; клік «Редагувати» показує редактор (мок `RichPageEditor` не потрібен — перевіряти `role="textbox"`/мітку). `page-client`: профіль 404/500 → бойові панелі видно, у профільних — помилка; конфлікт (`status.state === 'conflict'`) показує кнопку «Перезавантажити».
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related` по нових файлах і `route-scopes.test.ts`/`scope-size.test.ts` → PASS. Бюджет `[unitId]`: ставимо виміряне значення з `scope-size.test.ts` + 0.5 КБ у `route-budgets.ts`, фіксуємо нове значення в повідомленні коміту й `STATUS.md`; власник дозволив, питати не треба (лише ці бюджети маршрутів, не інші ratchet-и).
- [ ] **Step 3:** eslint, tsc, `pnpm cycles`, `pnpm test:ratchets`. Коміт `feat(units): inline lore, facts and gallery on the unit page`.

---

### Task 6: перенос профілю в бандлі (копіювання, клон, імпорт)

**Модель:** Sonnet.

**Files:**
- Create: `lib/server/templates/unit-profiles.ts`
- Modify: `lib/server/templates/bundle.ts` (тип `Bundle` += `unitProfiles?: BundleUnitProfile[]`; `BundleSchema` += опційний масив; `TemplateDb` += `Partial<Pick<Prisma.TransactionClient, 'unitProfile' | 'unitProfileRelease'>>`), `lib/server/templates/export-campaign.ts` (`exportCampaign` додає ефективні профілі експортованих юнітів — локальний рядок або базовий на `baseVersion`, як їх бачить кампанія; `exportLocalLayer` — лише локальні рядки, бо базові клон бачить через ту саму базу; `exportNames`/`exportSkeleton` — ні), `lib/server/templates/import-bundle.ts` (після запису рядків — `importUnitProfiles`), `lib/server/content/copy/plan.ts` (`plan.bundle.unitProfiles` = профілі юнітів із `toCreate`, також у `removeFromPlan`)
- Test: `lib/server/templates/__tests__/unit-profiles.test.ts`, доповнити тести `import-bundle`/`copy/plan`

**Interfaces:**
```ts
// lib/server/templates/unit-profiles.ts
export interface BundleUnitProfile { unitId: string; lore: unknown; facts: unknown; gallery: string[] }

export const bundleUnitProfileSchema = z.object({
    unitId: z.string().regex(CONTENT_ID_RE),
    lore: z.unknown(),
    facts: z.unknown(),
    gallery: z.array(z.string().max(2048)).max(UNIT_PROFILE_GALLERY_MAX),
});

export async function exportUnitProfiles(
    db: TemplateDb,
    campaignId: string,
    unitIds: string[]
    opts?: { localOnly?: boolean }
): Promise<BundleUnitProfile[]>; // effective profiles (local, else base at baseVersion); [] when db.unitProfile is absent (test fakes)

export async function importUnitProfiles(
    db: TemplateDb,
    profiles: BundleUnitProfile[],
    campaignId: string,
    mapId: (sourceUnitId: string) => string // idMap.get(id) ?? id: layered imports keep base ids
): Promise<void>; // upsert by (campaignId, unitId); version reset to 1

export function profilesOf(source: Bundle, unitIds: ReadonlySet<string>): BundleUnitProfile[];
```
`importBundle` імпортує лише профілі юнітів, що є в `bundle.units` (рядки `reuse` бандла не мають — існуючий профіль цілі не перезаписується). Порожній профіль (без рядка) у бандл не потрапляє.

- [ ] **Step 1: тести.** Експорт: профілі лише для `unitIds`, без `campaignId`/`id`/дат; без `db.unitProfile` → `[]`; шарова кампанія — базовий профіль базового юніта потрапляє в `exportCampaign`, але не в `exportLocalLayer`. Імпорт: `mapId` переписує `unitId`; повторний імпорт оновлює (upsert), `version` = 1. Схема бандла: бандл без `unitProfiles` валідний (старі шаблони); `unitProfiles` з невалідним `unitId` → `BundleInvalidError`. План копіювання: вибрано 2 юніти з 3 → `plan.bundle.unitProfiles` має 2 записи; `removeFromPlan` прибирає профіль видаленого юніта.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related lib/server/templates/bundle.ts lib/server/templates/export-campaign.ts lib/server/templates/import-bundle.ts lib/server/content/copy/plan.ts lib/server/content/copy/apply.ts` → PASS (включно з наявними тестами шаблонів/синку).
- [ ] **Step 3:** eslint, tsc, `pnpm cycles`. Коміт `feat(units): carry unit profiles through bundles and content copy`.

---

### Task 7: публікація профілів шаблону в `unit_profiles_base`

**Модель:** Sonnet.

**Як працює зараз (перевірено):** `publishTemplateVersion` (`lib/server/templates/publish.ts`) бере `exportCampaign(db, templateId)`, для кожної `BUNDLE_TABLES` порівнює хеші відкритих рядків `*_base` (`validTo: null`) з поточними, закриває змінені/видалені (`validTo = version`) і вставляє нові з `validFrom = version`; версію дає `bumpContentVersion`, лише якщо щось змінилось. Шарова кампанія (`baseSourceId`, `baseVersion`) читає базу через вікно `validAt` (`lib/db/layer/shared.ts`); `latestPublishedVersion` агрегує `validFrom/validTo` по всіх `*_base` і визначає `baseVersion` нової кампанії. Міграція потрібна лише та, що в Task 1 (`unit_profiles_base`); читання — Task 2 (`readUnitProfile`).

**Files:**
- Create: `lib/server/templates/unit-profile-release.ts`
- Modify: `lib/server/templates/publish.ts` (план профілів поруч із планами таблиць: `touched` враховує профілі; закриття/вставки тим самим `version`), `latestPublishedVersion` (+ агрегат `unitProfileRelease`)
- Test: `lib/server/templates/__tests__/unit-profile-release.test.ts`, доповнити `lib/server/templates/__tests__/publish.test.ts`

**Interfaces:**
```ts
// lib/server/templates/unit-profile-release.ts
export const profileHash = (p: Pick<BundleUnitProfile, 'lore' | 'facts' | 'gallery'>): string; // sha1 of stable JSON

export interface ProfileReleasePlan {
    inserts: BundleUnitProfile[];
    closes: string[]; // unitIds whose open row changed or whose profile/unit is gone
}

export async function planProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    current: BundleUnitProfile[] // bundle.unitProfiles of exportCampaign (template is a plain campaign)
): Promise<ProfileReleasePlan>;

export async function applyProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    plan: ProfileReleasePlan,
    version: number
): Promise<void>; // updateMany validTo = version for closes; createMany validFrom = version for inserts (chunks of 200)
```

- [ ] **Step 1: тести** (фейкова БД або інтеграційний за прецедентом `publish.test.ts`):
  - перша публікація з профілем → рядок `unit_profiles_base` `validFrom = v1`, `validTo null`;
  - повторна публікація без змін → версія не бампиться, рядків не додано;
  - зміна лише лору → бамп версії `v2`, старий рядок `validTo = v2`, новий `validFrom = v2`; `latestPublishedVersion === v2`;
  - видалення юніта (або профілю) в шаблоні → відкритий рядок закрито;
  - шарова кампанія на `v1` після публікації `v2` бачить лор `v1` (`readUnitProfile`), на `v2` — новий;
  - кампанія, створена з опублікованого шаблону (`create-layered` прецедент `lib/server/campaigns/__tests__/create-layered.integration.test.ts`), відкриває профіль базового юніта без локального рядка.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related lib/server/templates/publish.ts lib/server/templates/unit-profile-release.ts lib/server/units/profile-store.ts` → PASS (наявні тести публікації й sync без змін очікувань).
- [ ] **Step 3:** eslint, tsc, `pnpm cycles`. Коміт `feat(templates): publish unit profiles to unit_profiles_base`.

---

### Task 8: прибирання осиротілих файлів `unit-profile`

**Модель:** Sonnet.

**Files:**
- Create: `lib/server/units/profile-file-sweep.ts`, `lib/server/units/__tests__/profile-file-sweep.test.ts`
- Modify: `lib/supabase/world-map-storage.ts` (`listUnitProfileFiles`, `removeUnitProfileObjects` на `worldMaps.list/removeNames` з власником `${campaignId}/${UNIT_PROFILE_UPLOAD_PREFIX}`), `app/api/cron/assistant-cleanup/route.ts` (виклик поруч із `sweepAllOrphanLocationFiles`, помилка лише логується)

**Interfaces:**
```ts
export async function sweepOrphanUnitProfileFiles(
    campaignId: string,
    opts?: { olderThanMs?: number } // default LOCATION_ORPHAN_MIN_AGE_MS
): Promise<{ deleted: number }>;
export async function sweepAllOrphanUnitProfileFiles(): Promise<{ unitProfileFilesDeleted: number }>;
```
Рішення: відбір сиріт — наявна чиста `pickOrphanLocationFiles` (перевикористати, не копіювати). Посилання шукаються одним `$queryRaw` по імені файлу (32 hex) в усіх `unit_profiles` (`gallery`, `lore`, `facts`) **будь-якої кампанії** та в усіх `unit_profiles_base`: скопійований профіль і опублікований шаблон посилаються на сховище кампанії-джерела. Кампанії для обходу — `distinct campaignId` з `units` ∪ `unit_profiles` ∪ `distinct sourceCampaignId` з `unit_profiles_base` (як `sweepAllOrphanLocationFiles` обходить кампанії з картами); помилка однієї кампанії лише логується.

- [ ] **Step 1: тести** (`isolated`, моки `listUnitProfileFiles`/`removeUnitProfileObjects` і `prisma.$queryRaw`): файл без посилань і старший за поріг → видалено; молодший → лишився; файл, на який посилається профіль іншої кампанії → лишився; файл з `unit_profiles_base` → лишився; порожній лістинг → `{ deleted: 0 }` без SQL; збій однієї кампанії в `sweepAll…` логується, решта обходиться.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related lib/server/units/profile-file-sweep.ts "app/api/cron/assistant-cleanup/route.ts"` → PASS.
- [ ] **Step 3:** eslint, tsc, `pnpm cycles`. Коміт `feat(units): sweep orphan unit profile files`.

---

### Task 9: what's new і довідка

**Модель:** Sonnet (дрібна, разом з Task 8 одним диспетчем, якщо зручно).

**Files:**
- Modify: `lib/onboarding/whats-new.ts` (перший запис `{ id: '2026-12-08-unit-spell-pages', date: '2026-12-08', audience: 'dm' }`), `messages/{uk,en}/whatsNew.json` (`title`, `body`: сторінки перегляду юніта й закляття, редагування окремо, лор/факти/галерея юніта)
- Modify: `lib/onboarding/help/dm.ts` (стаття `dm-units-balance`, секція `s0` += блок `{ kind: 'p' }`), `messages/{uk,en}/help.json` (`dm-units-balance.sections.s0.b1`)
- Test: наявні `lib/onboarding/__tests__/*`, `lib/i18n/__tests__/parity.test.ts`, `scope-size.test.ts` (root chunk)

- [ ] `pnpm test:related lib/onboarding/whats-new.ts lib/onboarding/help/dm.ts` + parity → PASS; root chunk у бюджеті. Коміт `docs(onboarding): what's new for unit and spell pages`.

---

### Task 10: жива перевірка в браузері

**Модель:** Sonnet (агент із `claude-in-chrome`; `next build && next start`, локальна Docker-БД з застосованою міграцією).

- [ ] Сторінка юніта без профілю: порожні лор/факти, галереї немає, в БД рядка немає. Додати лор (з зображенням), теги, поля, галерею (2 фото) — автозбереження, статус «Збережено», після перезавантаження все на місці; lead у hero.
- [ ] Дві вкладки: правка в обох → друга отримує конфлікт, «Перезавантажити» підтягує свіжу версію.
- [ ] Сторінка локації у світі: лор, факти з шаблоном, галерея, таблиці, банер — як до виносу.
- [ ] Видалити юніт → рядка профілю немає. Скопіювати юніт з профілем в іншу кампанію (`ContentCopy`) → профіль на місці; додати нове фото в цілі — зберігається.
- [ ] Опублікувати шаблон із профілем юніта, створити з нього кампанію → профіль видно; змінити лор у шаблоні без публікації → у кампанії старий; опублікувати й оновити кампанію до нової версії → новий; редагування в кампанії створює локальну копію, шаблон не змінюється.
- [ ] Прибирання сиріт: вручну викликати `sweepOrphanUnitProfileFiles(campaignId, { olderThanMs: 0 })` через `tsx`-скрипт на локальній БД — видалене з галереї фото зникає зі сховища, фото скопійованого профілю в іншій кампанії лишається.
- [ ] 1440 і 375 px, палітри `tavern`/`parchment`, світлі теми.
- [ ] **Stage-перевірка неможлива:** міграція застосовується лише production-білдом з `main`, preview ділить прод-БД і не мігрує — до пушу перевірка лише локальна; зазначити у звіті.

---

### Task 11: `/simplify`, документація, повний прогін, Opus-рев'ю хвилі, локальний мердж

**Модель:** Sonnet для simplify/docs/прогону; **Opus** — одне фінальне рев'ю всієї хвилі A+B+C.

- [ ] `/simplify` на diff C (1 агент); `pnpm test:changed`.
- [ ] Документація: `docs/architecture/world-map.md` (редактори в `components/rich-page`, `useVersionedDraft`), `docs/architecture/ui-layers.md` (новий шар `rich-page`, профіль юніта), `docs/architecture/i18n.md` (namespace/пакет `richPage`), `docs/architecture/content-api.md` (`unitProfiles` у бандлі, копіюванні, видаленні; публікація в `unit_profiles_base` і читання шаровою кампанією), `docs/architecture/world-map.md` або `ops.md` (cron-прибирання сиріт `unit-profile`), `.claude/rules/db-deploy.md` (рядок про `unit_profiles` без FK на `units` і `UnitProfileRelease` замість `UnitProfileBase`), `docs/STATUS.md` (хвиля A+B+C; міграція `20270104000000_unit_profiles` не застосована до пушу; нові значення бюджетів i18n-маршрутів).
- [ ] Перевірити `ps -Ao pid,pcpu,command -r | grep -E "eslint|vitest|next"`, потім один повний `pnpm test:run`, `pnpm cycles`, `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`.
- [ ] Opus-рев'ю (`superpowers:requesting-code-review`) на `git diff main...HEAD`; виправлення — Sonnet; повторно `pnpm test:changed`.
- [ ] Specs/plans `git mv` у `docs/archive/superpowers/` у коміті мерджу; мердж у локальний `main` у тимчасовому worktree (основна тека може бути переключена іншою сесією). **Не пушити** без явного «так» власника (пуш у `main` = production-білд і застосування міграції).

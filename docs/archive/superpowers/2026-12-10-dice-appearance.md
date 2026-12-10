# Dice Appearance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Dice" tab in account settings where each user styles their 3D dice (per-type face colours, ink, material, face image, 5 presets); every campaign viewer sees each die in its roller's style.

**Architecture:** The style is a JSON column on `users`, edited through account routes and a React Query hook; a campaign endpoint returns the styles of the DM and members. The pure FX layer tags every die with its `rollerId`; `styleDice` attaches a style per die before `DiceStage.play`; `scene.ts` builds atlases/materials per style. Engine (physics, layout, timing) is untouched.

**Tech Stack:** Next.js 16 App Router, React 19, TanStack Query, Prisma 6 (Postgres/Supabase), Supabase Storage, three.js 0.186, Zod, next-intl, Vitest.

**Spec:** `docs/archive/superpowers/2026-12-10-dice-appearance-design.md`

## Global Constraints

- Migration is expand-only: `ALTER TABLE "users" ADD COLUMN "dice_style" JSONB;` — nothing else.
- Commit author email must be `viksam8000@gmail.com` (`git config user.email` in this worktree; already set).
- No `git push`, no preview: the owner says «так» first.
- Layering: routes thin → `lib/api/dice-style.ts` → hooks in `lib/hooks/account/` → components only render. Components/app never import `@/lib/api/*` or call `fetch`. Query keys only via `accountKeys` factory.
- `lib/utils` never imports `lib/server`. Imports via `@/…`, never `../../`.
- No Cyrillic in code/comments (ESLint + ratchet); texts in `messages/{uk,en}/diceStyle.json`; English comments only, minimal.
- Premium design rule: restrained UI, no backgrounds, gold only for meaning; HUD/UI kit from `components/hud`, `components/ui`.
- Image: client crop 256×256 via `cropSquareToBlob` (`@/lib/utils/common/image-resize`), server limit 512 KB, types webp/jpeg, upload with `cacheControl: YEAR_CACHE_SECONDS`.
- Classic preset reproduces today's look exactly (`FACE_COLOR` table from `components/dice/scene.ts`, white ink, plastic roughness 0.38 / metalness 0.12).
- A roll never waits on the network for an image; any style failure falls back to Classic silently (`console.warn` only).
- Tests: agents run only `pnpm test:related <files>` / `pnpm test:run <file>`; the full `pnpm test:run` once, in Task 9. Lint per touched file: `pnpm exec eslint --fix <files>`. Never run two heavy jobs in parallel.

## Review Focus

1. **Image URL that 404s or lacks CORS** — the die renders without the image and the roll plays on time; no `SecurityError` thrown from `texImage2D` (Task 6 test: preload with a failing `Image` leaves the atlas valid).
2. **Stored JSON of an old/invalid shape** (missing a face key, bad hex, unknown material) — treated as Classic in both own-style and campaign-styles reads, never a 500 (Task 1 `parseStoredDiceStyle` test, Task 3 route test with a corrupt row).
3. **One throw with several owners** — a DM fireball whose save dice belong to two players shows each player's style; a roller absent from `initiativeOrder` (fled/removed) → Classic (Task 5 + Task 7 tests).
4. **Readability** — every preset's ink vs every face colour has contrast ≥ 3:1; with an image, numbers always get an outline (Task 1 test).
5. **Settings draft** — picking a preset, then changing one colour switches to "Custom" and keeps the other preset fields; "Reset" clears the image too (Task 4 draft test, Task 3 DELETE test).

---

## File map

| File | Responsibility |
| --- | --- |
| `types/dice-style.ts` | `DiceStyle`, `DiceMaterial`, `DicePresetId`, `DiceFaceKey`, `CampaignDiceStyles` |
| `lib/schemas/dice-style.ts` | Zod `diceStyleSchema`, `diceImageTicketSchema`, `diceImageCommitSchema` |
| `lib/constants/dice-style.ts` | presets, `CLASSIC_DICE_STYLE`, bucket/limits/rate constants |
| `lib/utils/dice-style/*.ts` | pure: `parseStoredDiceStyle`, `styleKey`, `faceColor`, `needsOutline`, `materialParams`, `applyPreset`, `diceOwnerResolver` |
| `lib/theme/contrast-text-color.ts` | export new `contrastRatio(a, b)` (reuse existing `luminance`) |
| `prisma/schema/core.prisma` + migration | `User.diceStyle Json? @map("dice_style")` |
| `lib/supabase/user-dice-image-storage.ts` | `userDiceImages = imageBucketStorage({...})` |
| `lib/server/users/dice-style.ts` | get/save/clear own style, image ticket/commit/remove, campaign styles |
| `lib/server/account/storage-cleanup.ts` | add bucket to `USER_BUCKETS` |
| `app/api/account/dice-style/route.ts` | GET/PUT/DELETE own style |
| `app/api/account/dice-style/image/route.ts`, `…/image/ticket/route.ts` | commit/remove image, upload ticket |
| `app/api/campaigns/[id]/dice-styles/route.ts` | campaign styles |
| `lib/api/dice-style.ts` | `diceStyleApi` client wrapper |
| `lib/hooks/account/*` | `useDiceStyle`, `useSaveDiceStyle`, `useResetDiceStyle`, `useDiceStyleDraft`, `useDiceImageUpload`, `useCampaignDiceStyles` |
| `lib/utils/battle/fx/dice/{types,from-action,style}.ts` | `DieFx.rollerId/style`, `diceThrowsOf` tags, `styleDice` |
| `components/dice/{scene,materials,atlas,DiceStage}.ts(x)` | style-aware rendering, `contained`, `preload` |
| `components/fx/BattleFxLayer.tsx`, `components/dice/DiceRoller.tsx`, `components/character-profile/rest/SheetRollDialog.tsx` | wiring |
| `app/(app)/settings/dice/*`, `components/dice-style/*` | settings tab |
| `components/layout/profile-menu.ts`, `app/(app)/settings/layout.tsx`, `lib/i18n/core-namespaces.ts`, `messages/*/{diceStyle,common,whatsNew,help}.json`, `lib/onboarding/{whats-new.ts,help/*}` | nav, i18n, onboarding |

---

### Task 1: Types, schema, presets, pure style helpers

**Files:**
- Create: `types/dice-style.ts`, `lib/schemas/dice-style.ts`, `lib/constants/dice-style.ts`, `lib/utils/dice-style/{index,parse,render,presets}.ts`
- Modify: `lib/theme/contrast-text-color.ts` (export `contrastRatio`)
- Test: `lib/utils/dice-style/__tests__/{parse,render,presets}.test.ts`, `lib/theme/__tests__/contrast-ratio.test.ts`

**Interfaces — Produces:**
```ts
// types/dice-style.ts
export type DiceFaceKey = '4' | '6' | '8' | '10' | '12' | '20';
export type DiceMaterial = 'plastic' | 'metal' | 'glass' | 'stone';
export type DicePresetId = 'classic' | 'dragon-gold' | 'ice-crystal' | 'obsidian' | 'bone';
export interface DiceStyle {
  preset: DicePresetId | null;
  faces: Record<DiceFaceKey, string>;   // '#rrggbb'
  ink: string;
  material: DiceMaterial;
  imageUrl: string | null;
  imageOpacity: number;                 // 0.2..1
}
export interface CampaignDiceStyles { dmUserId: string; styles: Record<string, DiceStyle> }

// lib/constants/dice-style.ts
export const DICE_FACE_KEYS: readonly DiceFaceKey[];
export const DICE_MATERIALS: readonly DiceMaterial[];
export const DICE_PRESETS: Record<DicePresetId, Omit<DiceStyle, 'preset' | 'imageUrl' | 'imageOpacity'>>;
export const CLASSIC_DICE_STYLE: DiceStyle;            // preset 'classic', FACE_COLOR values, ink '#ffffff', plastic, no image, opacity 0.6
export const USER_DICE_IMAGES_BUCKET = 'user-dice-images';
export const USER_DICE_IMAGE_SIZE = 256;
export const MAX_USER_DICE_IMAGE_BYTES = 512 * 1024;
export const USER_DICE_IMAGE_FORMATS = { 'image/webp': 'webp', 'image/jpeg': 'jpg' } as const;
export const USER_DICE_IMAGE_CONTENT_TYPES: readonly ['image/webp', 'image/jpeg'];
export type UserDiceImageContentType = (typeof USER_DICE_IMAGE_CONTENT_TYPES)[number];
export const USER_DICE_IMAGE_RATE = { limit: 10, windowSeconds: 600 } as const;
export const DICE_IMAGE_OPACITY = { min: 0.2, max: 1, default: 0.6 } as const;

// lib/schemas/dice-style.ts
export const diceStyleSchema: z.ZodType<DiceStyle>;   // hex /^#[0-9a-f]{6}$/i, opacity min/max, imageUrl z.string().url().nullable()
export const diceImageTicketSchema;                    // { contentType: z.enum(USER_DICE_IMAGE_CONTENT_TYPES) }
export const diceImageCommitSchema;                    // { url: z.string().url() }

// lib/utils/dice-style
export function parseStoredDiceStyle(raw: unknown): DiceStyle | null;     // safeParse; invalid -> null
export function applyPreset(id: DicePresetId, current: DiceStyle): DiceStyle; // keeps imageUrl/imageOpacity
export function styleKey(style: DiceStyle): string;                       // stable string of all render-relevant fields
export function faceColor(style: DiceStyle, sides: DieSides): string;
export function needsOutline(style: DiceStyle, sides: DieSides): boolean; // imageUrl || contrastRatio(ink, face) < 4.5
export interface MaterialParams { kind: 'standard' | 'physical'; roughness: number; metalness: number; transparent?: boolean; opacity?: number; clearcoat?: number; grain?: boolean }
export function materialParams(material: DiceMaterial): MaterialParams;

// lib/theme/contrast-text-color.ts
export function contrastRatio(a: string, b: string): number;
```

Decisions:
- `lib/utils/dice-style` imports `DieSides` from `@/types/battle-actions`; no three.js, no DOM.
- Material table: plastic `{standard, 0.38, 0.12}`; metal `{standard, 0.22, 0.85}`; glass `{physical, 0.05, 0, transparent, opacity 0.78, clearcoat 1}`; stone `{standard, 0.9, 0, grain: true}`.
- Preset hex values: pick so every ink/face pair has contrast ≥ 3 (outline handles the 3–4.5 band). Suggested: dragon-gold faces `#b8862a…#8a5a1c` ink `#2a1a08`; ice-crystal `#7fb8e0…#3f7fb8` ink `#ffffff`; obsidian `#1c1626…#3a2450` ink `#e8c46a`; bone `#e8dcc4…#cbb894` ink `#4a2e1a`. Classic must equal today's `FACE_COLOR` exactly.

- [ ] **Step 1: Failing tests** — cases:
  - `parseStoredDiceStyle`: valid style roundtrips; `null`/`undefined` → null; missing `faces['20']` → null; `'#zzz'` → null; `material: 'wood'` → null; opacity 1.5 → null.
  - `applyPreset('obsidian', styleWithImage)` keeps `imageUrl`/`imageOpacity`, sets `preset: 'obsidian'`.
  - `styleKey` equal for deep-equal styles, differs when any face/ink/material/imageUrl/opacity changes, ignores `preset`.
  - `faceColor(CLASSIC_DICE_STYLE, 20) === '#5a46c8'` (and the other five match `FACE_COLOR`).
  - `needsOutline`: true with image; false for Classic d20 (white on `#5a46c8`); true for a pale face with white ink.
  - Presets: for every preset and every face key `contrastRatio(ink, face) >= 3`; every preset passes `diceStyleSchema` once completed with `preset/imageUrl/imageOpacity`.
  - `contrastRatio('#000000', '#ffffff')` ≈ 21; symmetric.
- [ ] **Step 2:** `pnpm test:run lib/utils/dice-style lib/theme/__tests__/contrast-ratio.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command → PASS; `pnpm exec eslint --fix` on touched files.
- [ ] **Step 5:** Commit `feat(dice-style): types, schema, presets, pure helpers`.

---

### Task 2: DB column, storage bucket, server module

**Files:**
- Modify: `prisma/schema/core.prisma` (`User`: `diceStyle Json? @map("dice_style")` after `palette`)
- Create: `prisma/migrations/20270106000000_user_dice_style/migration.sql` (pick a timestamp after the latest dir; check `ls prisma/migrations | tail -2` first)
- Create: `lib/supabase/user-dice-image-storage.ts`, `lib/server/users/dice-style.ts`
- Modify: `lib/server/account/storage-cleanup.ts` (`USER_BUCKETS` += `USER_DICE_IMAGES_BUCKET`)
- Test: `lib/server/users/__tests__/dice-style.test.ts`, `prisma/__tests__/user-dice-style-migration.test.ts`

**Interfaces — Consumes:** Task 1 types/constants/`parseStoredDiceStyle`. **Produces:**
```ts
// lib/supabase/user-dice-image-storage.ts
export const userDiceImages: ReturnType<typeof imageBucketStorage<UserDiceImageContentType>>;

// lib/server/users/dice-style.ts  ('server-only')
export function getUserDiceStyle(userId: string): Promise<DiceStyle | null>;
export function saveUserDiceStyle(userId: string, style: DiceStyle): Promise<Result<DiceStyle>>;
//   imageUrl !== null && !userDiceImages.ownedPath(userId, imageUrl) -> { ok:false, message: API_ERRORS.INVALID_BODY }
//   user missing -> { ok:false, message: API_ERRORS.NOT_FOUND }
export function clearUserDiceStyle(userId: string): Promise<Result<{ ok: true }>>; // column NULL + remove all images
export function createUserDiceImageTicket(userId: string, contentType: UserDiceImageContentType): Promise<Result<SlideUploadTicket>>;
export function commitUserDiceImage(userId: string, url: string): Promise<Result<{ imageUrl: string }>>;
//   ownedPath check; removes the user's other objects older than 10 min (copy avatar's stale logic via userDiceImages.list/removeNames)
export function removeUserDiceImages(userId: string): Promise<void>;
export function getCampaignDiceStyles(campaignId: string): Promise<CampaignDiceStyles | null>;
//   campaign -> dmUserId; users where id = dmUserId or in CampaignMember(campaignId); select { id, diceStyle };
//   styles only for rows where parseStoredDiceStyle(...) !== null; campaign missing -> null
```

Decisions:
- `commitUserDiceImage` does not change the stored style; the client saves `imageUrl` with the next PUT. This keeps one write path for the style.
- Migration SQL is exactly `ALTER TABLE "users" ADD COLUMN "dice_style" JSONB;` (no RLS line needed: no new table; `migrations-rls.test.ts` stays green).
- Run `pnpm exec prisma migrate dev --name user_dice_style` against the local Docker DB (see memory `project-infra`), then rename the folder only if the generated timestamp sorts before the latest existing one.

- [ ] **Step 1: Failing tests** (`vi.mock('@/lib/db')` with a prisma stub, `vi.mock('@/lib/supabase/user-dice-image-storage')`):
  - `getUserDiceStyle`: corrupt JSON → null; valid → style.
  - `saveUserDiceStyle`: foreign image URL → INVALID_BODY, no update call; `updateMany` count 0 → NOT_FOUND; ok writes the object.
  - `clearUserDiceStyle` sets `diceStyle: Prisma.DbNull` (or `Prisma.JsonNull` per schema null semantics — use `DbNull` so the column is SQL NULL) and calls image removal.
  - `getCampaignDiceStyles`: returns DM + members, skips null/corrupt rows, includes `dmUserId` even when the DM has no style; unknown campaign → null.
  - Migration test: the migration file contains only the `ADD COLUMN` statement (no `DROP`, no `ALTER COLUMN`).
- [ ] **Step 2:** `pnpm test:run lib/server/users/__tests__/dice-style.test.ts prisma/__tests__/user-dice-style-migration.test.ts` → FAIL.
- [ ] **Step 3:** Implement; `pnpm exec prisma generate`.
- [ ] **Step 4:** Tests PASS; `pnpm test:related lib/server/account/storage-cleanup.ts`; eslint on touched files.
- [ ] **Step 5:** Commit `feat(dice-style): users.dice_style column, image bucket, server module`.

---

### Task 3: API routes

**Files:**
- Create: `app/api/account/dice-style/route.ts` (GET, PUT, DELETE), `app/api/account/dice-style/image/route.ts` (PUT commit, DELETE), `app/api/account/dice-style/image/ticket/route.ts` (POST), `app/api/campaigns/[id]/dice-styles/route.ts` (GET)
- Test: `app/api/account/dice-style/__tests__/routes.test.ts`, `app/api/campaigns/[id]/dice-styles/__tests__/route.test.ts`

**Interfaces — Consumes:** Task 2 server functions, Task 1 schemas. **Produces (HTTP):**
- `GET /api/account/dice-style` → `{ style: DiceStyle | null }`
- `PUT /api/account/dice-style` body `DiceStyle` → `{ style }`; 400 invalid body / foreign image; 404 no user
- `DELETE /api/account/dice-style` → `{ ok: true }`
- `POST /api/account/dice-style/image/ticket` body `{ contentType }` → `SlideUploadTicket`; rate-limited (`checkRateLimit({ userId, scope: 'user-dice-image-upload', ...USER_DICE_IMAGE_RATE, memoryFallback: true })`)
- `PUT /api/account/dice-style/image` body `{ url }` → `{ imageUrl }`; `DELETE` → `{ ok: true }`
- `GET /api/campaigns/[id]/dice-styles` → `CampaignDiceStyles`; `requireCampaignAccess(id)` (403/404 from it); `null` from server → 404

All responses use `PRIVATE_NO_STORE_HEADERS`; errors via `errorResponse`/`handleApiError({ action: '…' })`. Copy the shape of `app/api/theme/route.ts` and `app/api/profile/avatar/ticket/route.ts`.

- [ ] **Step 1: Failing tests** (mock `@/lib/utils/api/api-auth` and `@/lib/server/users/dice-style`, as `app/api/account/__tests__/route.test.ts` does):
  - unauthenticated → 401 on every account route;
  - PUT with `material: 'wood'` → 400 with `issues`; PUT with server INVALID_BODY → 400; ok → 200 body echoes style;
  - GET with server returning null → `{ style: null }`;
  - DELETE calls `clearUserDiceStyle`;
  - ticket: rate limit denied → 429; `contentType: 'image/png'` → 400;
  - campaign route: access helper returns a 403 response → passes it through; server null → 404; ok → 200.
- [ ] **Step 2:** run the two test files → FAIL. **Step 3:** implement. **Step 4:** PASS + eslint.
- [ ] **Step 5:** Commit `feat(dice-style): account and campaign dice-style routes`.

---

### Task 4: Client API and hooks

**Files:**
- Create: `lib/api/dice-style.ts`, `lib/hooks/account/{useDiceStyle,useDiceStyleDraft,useDiceImageUpload,useCampaignDiceStyles}.ts`
- Modify: `lib/hooks/account/keys.ts`, `lib/hooks/account/index.ts`
- Test: `lib/hooks/account/__tests__/{useDiceStyleDraft,useDiceImageUpload}.test.tsx`

**Interfaces — Consumes:** Task 3 HTTP. **Produces:**
```ts
export const diceStyleApi = {
  get(): Promise<{ style: DiceStyle | null }>;
  save(style: DiceStyle): Promise<{ style: DiceStyle }>;
  reset(): Promise<{ ok: true }>;
  imageTicket(contentType: UserDiceImageContentType): Promise<SlideUploadTicket>;
  commitImage(url: string): Promise<{ imageUrl: string }>;
  removeImage(): Promise<{ ok: true }>;
  campaign(campaignId: string): Promise<CampaignDiceStyles>;
};
// accountKeys += diceStyle: ['account','dice-style'] as const, campaignDiceStyles: (id: string) => ['account','dice-style','campaign', id] as const

export function useDiceStyle(): { style: DiceStyle; saved: DiceStyle | null; isLoading: boolean };
//   style = saved ?? CLASSIC_DICE_STYLE; query errors (incl. 401) -> Classic; retry: false
export function useSaveDiceStyle(): { save(style: DiceStyle): Promise<void>; isPending: boolean; error: string | null };
export function useResetDiceStyle(): { reset(): Promise<void>; isPending: boolean };
export function useDiceStyleDraft(initial: DiceStyle): {
  draft: DiceStyle; dirty: boolean;
  actions: { pickPreset(id: DicePresetId): void; setFace(key: DiceFaceKey, hex: string): void; setAllFaces(hex: string): void;
             setInk(hex: string): void; setMaterial(m: DiceMaterial): void; setImage(url: string | null): void;
             setImageOpacity(v: number): void; reset(next: DiceStyle): void };
};
export function useDiceImageUpload(): { upload(file: File): Promise<string | null>; pending: boolean };
//   mirrors useAvatar: type/size checks (AVATAR_SOURCE_TYPES, MAX_AVATAR_SOURCE_BYTES), cropSquareToBlob(file, USER_DICE_IMAGE_SIZE),
//   ticket -> uploadToSignedUrl(..., { cacheControl: YEAR_CACHE_SECONDS }) -> commitImage; returns publicUrl; errors -> useNotify with diceStyle.image.* keys
export function useCampaignDiceStyles(campaignId: string | null): { resolveStyle(userId: string): DiceStyle | undefined; data: CampaignDiceStyles | null };
//   staleTime 10 min, retry false, enabled only with campaignId; errors -> data null
```

Decisions:
- Draft rule: any `set*` except `setImage`/`setImageOpacity` sets `preset: null`; `pickPreset` uses `applyPreset`.
- `useSaveDiceStyle` updates the `accountKeys.diceStyle` cache with the response (no refetch, egress).
- If the existing avatar error keys are reusable (`common.profile.avatar.*`), reuse them instead of new ones.

- [ ] **Step 1: Failing tests** (happy-dom, mock `@/lib/api/dice-style`):
  - draft: `pickPreset('bone')` → `preset 'bone'`, faces from preset; then `setFace('20', '#000000')` → `preset null`, other faces unchanged, `dirty` true; `setImageOpacity` keeps preset; `reset(x)` → `dirty` false.
  - image upload: `image/svg+xml` file → returns null + notify `badType`, no ticket call; happy path calls ticket → upload → commit with the ticket's `publicUrl`.
- [ ] **Step 2–4:** run → FAIL → implement → PASS; eslint.
- [ ] **Step 5:** Commit `feat(dice-style): client api and hooks`.

---

### Task 5: Pure FX — roller tagging and `styleDice`

**Files:**
- Modify: `lib/utils/battle/fx/dice/types.ts` (`DieFx` += `rollerId?: string; style?: DiceStyle`), `lib/utils/battle/fx/dice/from-action.ts`
- Create: `lib/utils/battle/fx/dice/style.ts` (export from `index.ts`), `lib/utils/dice-style/owner.ts` (`diceOwnerResolver`)
- Test: `lib/utils/battle/fx/dice/__tests__/{from-action-roller,style}.test.ts`, `lib/utils/dice-style/__tests__/owner.test.ts`

**Interfaces — Produces:**
```ts
// from-action.ts: toDie(group) sets rollerId: group.rollerId on each die; system percentile dice get rollerId: action.actorId
export function styleDice(
  spec: DiceThrowSpec,
  resolve: (rollerId: string) => DiceStyle | undefined,
  fallbackRollerId: string
): DiceThrowSpec;   // returns a new spec; each die gets style = resolve(die.rollerId ?? fallbackRollerId) (undefined allowed)

// lib/utils/dice-style/owner.ts
export function diceOwnerResolver(
  participants: readonly BattleParticipant[],
  styles: CampaignDiceStyles | null
): (participantId: string) => DiceStyle | undefined;
//   p = participants.find(id); !p || !styles -> undefined;
//   controlledByDm(p, styles.dmUserId) ? styles.styles[styles.dmUserId] : styles.styles[p.basicInfo.controlledBy]
```

- [ ] **Step 1: Failing tests:**
  - `diceThrowsOf` on an action with attack (rollerId A), save groups (rollerIds B and C), damage (A): every die carries its group's `rollerId`; save phase holds dice of B and C.
  - percentile system dice carry `action.actorId`.
  - `styleDice`: dice with rollerIds resolve per die; a die without `rollerId` uses `fallbackRollerId`; input spec not mutated.
  - `diceOwnerResolver`: DM unit (`controlledBy: 'dm'`) → DM style; player character → that player's style; participant controlled by the DM's own userId → DM style; unknown id → undefined; `styles` null → undefined.
  - Existing `lib/utils/battle/fx/dice/__tests__/*` still pass (layout spreads the new fields).
- [ ] **Step 2–4:** `pnpm test:related lib/utils/battle/fx/dice/from-action.ts lib/utils/battle/fx/dice/types.ts` → FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat(dice-style): per-die roller ids and styleDice`.

---

### Task 6: Style-aware rendering, `contained`, `preload`

**Files:**
- Create: `components/dice/atlas.ts` (canvas atlas drawing), `components/dice/materials.ts` (material factory + shared `onBeforeCompile` patch), `components/dice/images.ts` (URL image cache)
- Modify: `components/dice/scene.ts`, `components/dice/engine.ts` (`Backend.createDie` param type gains `style?: DiceStyle`; add `Backend.preload(urls: string[])` and `DiceEngine.preload`), `components/dice/DiceStage.tsx`, `components/fx/fx.css`
- Test: `components/dice/__tests__/{atlas,images}.test.ts`, extend `components/dice/__tests__/DiceStage.test.tsx`

**Interfaces — Consumes:** Task 1 helpers, Task 5 `DieFx.style`. **Produces:**
```ts
// atlas.ts
export function drawAtlas(canvas: HTMLCanvasElement, opts: { sides: DieSides; tens: boolean; units: boolean; style: DiceStyle; image: HTMLImageElement | null }): void;
export const atlasKey: (sides: DieSides, tens: boolean, units: boolean, style: DiceStyle) => string; // uses styleKey
// images.ts
export function createImageCache(onLoad: (url: string) => void): { get(url: string): HTMLImageElement | null; preload(url: string): void; dispose(): void };
//   new Image(); crossOrigin = 'anonymous' BEFORE src; onload -> onLoad(url); onerror -> console.warn, cache as failed (get -> null forever)
// materials.ts
export function createDieMaterial(style: DiceStyle, sides: DieSides, map: Texture, dropped: boolean): { material: Material; settle: { value: number } };
// DiceStage
export interface DiceStageHandle { play(spec: DiceThrowSpec): Promise<void>; cancel(): void; preload(styles: readonly DiceStyle[]): void }
export const DiceStage: ForwardRefExoticComponent<{ overlay?: boolean; contained?: boolean } & RefAttributes<DiceStageHandle>>;
```

Decisions:
- `drawAtlas`: fill `faceColor(style, sides)`; if `image`, `globalAlpha = style.imageOpacity` + `drawImage(image, cell)` per cell (image scaled to the cell), reset alpha; stone `grain`: deterministic noise (seeded, low alpha) so snapshots are stable; text in `style.ink`; if `needsOutline` → `strokeText` with `contrastTextColor(ink)`-opposite colour, `lineWidth = size * 0.08`, before `fillText`. Keep the 6/9 underline.
- Atlas cache in `createBackend` is keyed by `atlasKey`; when the image cache fires `onLoad(url)`, redraw every cached atlas whose style uses that URL and set `texture.needsUpdate = true`.
- `createDieMaterial`: `MeshPhysicalMaterial` for `kind: 'physical'`, else `MeshStandardMaterial`; the current `onBeforeCompile` body moves here unchanged except `uBase = faceColor(style, sides)`.
- `contained`: class `fx-dice-layer fx-dice-contained` with `.fx-dice-contained { position: absolute; inset: 0; z-index: auto; }`; no portal.
- `preload(styles)` collects non-null unique `imageUrl`s and forwards to `engine.preload` once the engine loads (queue the URLs if called earlier).
- Do not break the `sceneLoader` lazy import or the `client-entry-imports` test (no zod in the battle client chunk: `components/dice/*` must import only types + `lib/utils/dice-style` pure helpers, never `lib/schemas`).

- [ ] **Step 1: Failing tests** (happy-dom; mock canvas 2D context with a recording stub):
  - `atlasKey` differs for two styles differing only in ink.
  - `drawAtlas` Classic: fillStyle sequence starts with `#5a46c8` for d20, text colour `#ffffff`, no `strokeText`; with image: `drawImage` called `sides` times and `strokeText` called.
  - `createImageCache`: `crossOrigin` set before `src`; `onerror` → `get` returns null and no throw; `onload` → callback fired once per URL; second `preload` of the same URL creates no new Image.
  - `DiceStage`: `contained` renders without portal and with the contained class; `preload` before engine load is forwarded after load (mock `sceneLoader.load`).
- [ ] **Step 2–4:** `pnpm test:run components/dice` → FAIL → implement → PASS. Existing `engine.test.ts`, `faceLabel.test.ts`, `DiceStage.test.tsx` cases stay green.
- [ ] **Step 5:** Commit `feat(dice-style): style-aware dice atlas, materials, image preload`.

---

### Task 7: Wiring — battle, HUD roller, sheet rolls

**Files:**
- Modify: `components/fx/BattleFxLayer.tsx`, `components/dice/DiceRoller.tsx`, `components/character-profile/rest/SheetRollDialog.tsx`
- Create: `lib/hooks/battle/fx/useDiceStyleResolver.ts` (export from `lib/hooks/battle/fx` barrel if one exists, else from `lib/hooks/battle/index.ts`)
- Test: `lib/hooks/battle/fx/__tests__/useDiceStyleResolver.test.tsx`, extend `components/dice/__tests__/DiceStage.test.tsx` only if needed

**Interfaces — Consumes:** Task 4 `useCampaignDiceStyles`, `useDiceStyle`; Task 5 `styleDice`, `diceOwnerResolver`; Task 6 `DiceStageHandle.preload`. **Produces:**
```ts
export function useDiceStyleResolver(): {
  styled(spec: DiceThrowSpec, actorId: string): DiceThrowSpec;
  styles: readonly DiceStyle[];        // for stage.preload
};
//   const { campaignId, battle } = useBattleSceneData();
//   const { data } = useCampaignDiceStyles(campaignId);
//   resolve = diceOwnerResolver(battle.initiativeOrder, data)
```

Changes:
- `BattleFxLayer`: `const { styled, styles } = useDiceStyleResolver();` effect `useEffect(() => dice.current?.preload(styles), [styles])`; play becomes `dice.current?.play(styled(current.dice, current.actorId))`. Keep `labels`/`done` deps intact; add `styled` (memoised) to the effect deps.
- `DiceRoller`: `const { style } = useDiceStyle();` `play` wraps the spec: `styleDice(spec, () => style, '')`; preload `[style]`.
- `SheetRollDialog`: same as DiceRoller for its `stage.current?.play({ seed, groups })`.

- [ ] **Step 1: Failing test** for `useDiceStyleResolver` (mock scene data + `useCampaignDiceStyles`): a spec with dice of a DM unit and a player gets two different styles; styles query not resolved yet → dice without style (Classic in render).
- [ ] **Step 2–4:** run → FAIL → implement → PASS; `pnpm test:related components/fx/BattleFxLayer.tsx components/dice/DiceRoller.tsx components/character-profile/rest/SheetRollDialog.tsx`.
- [ ] **Step 5:** Commit `feat(dice-style): battle, roller and sheet dice use roller styles`.

---

### Task 8: Settings tab, navigation, i18n, onboarding

**Files:**
- Create: `app/(app)/settings/dice/page.tsx`, `app/(app)/settings/dice/page-client.tsx`, `components/dice-style/{DicePreview,PresetGrid,PresetSwatch,MaterialPicker,FaceColors,DiceImageField}.tsx`, `messages/{uk,en}/diceStyle.json`
- Modify: `components/layout/profile-menu.ts` (`ProfileMenuId` += `'dice'`; entry `{ id: 'dice', icon: Dices, labelKey: 'dice', href: '/settings/dice' }` after `preferences`), `messages/{uk,en}/common.json` (menu label next to `"preferences"`), `app/(app)/settings/layout.tsx` (`LocaleScope` += `'diceStyle'`), `lib/i18n/core-namespaces.ts` (`SITE_NAMESPACES` += `'diceStyle'`), `lib/onboarding/whats-new.ts` (new first entry `{ id: '2026-12-10-dice-style', date: '2026-12-10', audience: 'all', href: '/settings/dice' }`), `messages/{uk,en}/whatsNew.json`, `lib/onboarding/help/{player,dm or index}.ts` + `messages/{uk,en}/help.json` (article `dice-style`, audience covering both roles; follow `help-skeleton.test.ts`)
- Test: `app/(app)/settings/dice/__tests__/page-client.test.tsx`, `components/dice-style/__tests__/PresetGrid.test.tsx`

**Interfaces — Consumes:** Task 4 hooks, Task 6 `DiceStage contained`.

Page:
- `page.tsx`: redirect to `/sign-in?next=/settings/dice` without session (as preferences); `getUserDiceStyle(userId)` → `<PrefetchedQuery queryKey={accountKeys.diceStyle} data={{ style }}>` → `<DiceStyleClient />`.
- `page-client.tsx`: `useDiceStyle` → `useDiceStyleDraft(style)`; grid: left `DicePreview` (contained `DiceStage`, throws one of each d4…d20 with the draft on mount, on "Roll again", and 400 ms after the last draft change — debounce, so colour dragging doesn't spam throws), right column `PresetGrid` → `MaterialPicker` → `FaceColors` (six `<input type="color">` + ink + "same for all") → `DiceImageField` (upload via `useDiceImageUpload` → `actions.setImage(url)`, opacity slider, `next/image` 64px thumbnail, remove → `setImage(null)`); footer Save (`useSaveDiceStyle`, disabled when `!dirty`) and Reset (`useResetDiceStyle` → `actions.reset(CLASSIC_DICE_STYLE)`).
- `PresetSwatch`: inline SVG d20 silhouette (hexagon outline + inner triangle), facets filled with three of the preset's face colours, centred "20" in ink; material label below. No image assets.
- Mobile: single column, preview on top (height ~220px).

- [ ] **Step 1: Failing tests** (happy-dom, `enableRealIntl()` not needed — tests check keys):
  - page-client renders presets, material, colour inputs; clicking "Obsidian" marks it pressed; changing a colour input marks "Custom" pressed and enables Save; Save calls the mocked `save` with the draft.
  - `PresetGrid` renders 5 presets + Custom with `aria-pressed`.
  - profile-menu: an entry with `href: '/settings/dice'` exists (extend the existing profile-menu test if there is one).
- [ ] **Step 2–4:** run → FAIL → implement → PASS; `pnpm test:related` on `lib/i18n/core-namespaces.ts lib/onboarding/whats-new.ts components/layout/profile-menu.ts` (route budget / scope-size / whatsNew tests may need a budget bump — raise only the budget the test names, with a one-line reason).
- [ ] **Step 5:** Commit `feat(dice-style): settings Dice tab, nav, i18n, whats-new, help`.

---

### Task 9: Docs, full verification, live check

**Files:**
- Modify: `docs/architecture/platform.md` (account settings: dice style column + bucket), `docs/architecture/battle.md` (FX dice: per-die `rollerId`, `styleDice`, campaign styles), `docs/STATUS.md`

- [ ] **Step 1:** Update the docs (Ukrainian, matching the files' language; short).
- [ ] **Step 2:** `pnpm cycles`; `pnpm lint:dirs --changed main`; `pnpm exec tsc --noEmit`.
- [ ] **Step 3:** Full suite once: `pnpm test:run` (check `ps -Ao pid,pcpu,command -r | grep -E "eslint|vitest|next"` first). Fix failures.
- [ ] **Step 4:** Live check (subagent, `next build && next start`, local Docker DB with the migration applied, test accounts from memory `reference-test-accounts`):
  1. Player: settings → Dice → Obsidian → change d20 colour → Custom → upload an image → Save; reload keeps it.
  2. DM: pick Dragon gold.
  3. Battle with that player's hero and DM monsters (mixed races, delete leftovers after): player's attack dice in the player's style, monster dice in DM style, as seen from both accounts; a save-throw spell from the DM shows the player's style on the save dice.
  4. Image visible on faces (confirms Supabase CORS); if not, record it — dice must still render.
  5. HUD roller on the show page and a sheet roll use the own style.
  6. Reset → Classic and image removed from the bucket.
- [ ] **Step 5:** Commit `docs: dice appearance`; report to the owner. Push/preview only after «так»; "done" only after the preview check (global rule).

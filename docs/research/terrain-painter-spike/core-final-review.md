# Final review: terrain painter part 1 (core), 6eca756d5..aca8aaf13

Reviewer: Opus, read-only, one pass over the full diff plus the surrounding code it touches (battle-map save path, storage helpers, schemas). No tests, tsc or lint were run (as instructed).

**Verdict: ready-after-fixes.** The two Criticals and I1–I5 must be fixed before this becomes the base for parts 2–4. I6–I8 change the core contract, so fix them before the parts fork too, or the parts will each patch core in parallel.

Counts: Critical 2 · Important 8 · Minor 18

---

## Strengths

- The server protocol is solid. `lockOwner` takes the map row `FOR UPDATE` before reading `terrain_art`, so save/save, save/bake and the first-save race are all serialized. The unique FK indexes back this up. Stale bakes return `{stale:true}` without writing anything, and `sceneVersion > current` gives 409 (art-service.ts:163-171).
- `TerrainBinding` (binding.ts) keeps world and battle differences out of the service cleanly. Battle bake rebuilds the save input from header + snapshot + kept `tileLayers`, so no map fields get dropped (the fix from round 1).
- Pure core modules (brush, coverage, tiles, history, mechanics, bake-size, png) are small, deterministic and tested on their edge cases (clipping, huge radius, 50/51%, budget eviction).
- The PNG encoder/decoder is correct (see Q6). The "canvas premultiplies alpha" rationale is right, and the decoder writes into a plain `Uint8Array` so the filter arithmetic wraps modulo 256.
- Migration: RLS and the one-owner CHECK are present, and the SQL matches what Prisma would generate (see Q1).
- i18n, layering and ratchets are respected: no `fetch` in components, `terrainKeys` factory, api-errors split to stay under the size ratchet, systems root imported in the routes.

---

## Critical

### C1. Painted layers are gated by the saved mask-URL list, so new scenes show nothing and bake to a blank base
- **Where:** `lib/utils/canvas/terrain/uniforms.ts:58` (`if (slot.mask >= scene.masks.length) return;`), used by `renderer.setScene` (renderer.ts:159-161). `TerrainEditor.tsx:173,196` feeds it `sceneDraft`. `useTerrainEditor` never updates `sceneDraft.masks`, which only holds the URLs from the last load.
- **Failure:** The DM opens the editor on a new scene (`masks: []`) and paints grass. `useTerrainEditor.materialIndex` adds the material and the in-memory `maskSet` gets data, but `buildLayerUniforms` emits **no layers** because `scene.masks.length === 0`. Nothing appears on the canvas. Clicking Save uploads the masks and saves the scene. `bakeTerrainImage` then only calls `uploadMasks`, and the renderer still has the uniforms from `sceneDraft` (no layers), so **the baked WebP is plain base**. That image is written to `WorldMap.imageUrl` or the battle background. The same thing happens on an existing scene once a 5th/9th/13th material needs a new mask index. Review Focus 3 was implemented literally ("`masks: []` → base only") against the wrong source of truth.
- **Fix:** Gate layers on the in-memory mask count, not on URLs. Either `buildLayerUniforms(scene, maskCount)` or drop the check entirely, since `render()` already skips layers whose mask texture is missing (renderer.ts:363-366). Update the test to "0 in-memory masks → base only". Also call `renderer.setScene(record.scene ?? sceneDraft, new Map())` before baking, so the bake never relies on the last async effect.

### C2. The battle-map save schema rejects `kind:'feature'` and strips `origin`/`cover`, so derived mechanics cannot be stored
- **Where:** `lib/schemas/battles.ts:100-140` (`battleMapObject.terrain` cell: `kind: z.enum(['wall','barrier','hazard','difficult'])`, no `origin`, no `cover`). It is used by `battleMapSaveSchema`, which is the `save` part of the battle terrain PUT (`app/api/campaigns/[id]/maps/[mapId]/terrain/route.ts:23`). Producer: `lib/utils/terrain/mechanics.ts:34-38`.
- **Failure:** (a) Any material with only `obscured`/`cover` gives a `feature` cell, and the PUT returns 400 `INVALID_BODY`. The whole save fails, scene included, because both are written in one transaction. (b) Zod's default strip mode silently removes `origin:'art'` from `hazard`/`difficult` cells. On the next save `deriveTerrainMechanics` treats them as manual (`c.origin !== 'art'` → keep), so the old derived cells stick forever and the spec rule "re-save replaces only `origin:'art'`" is broken. `cover` is lost the same way. The battle-start path also copies `map.terrain` through this schema. The route test mocks the service, so nothing caught it.
- **Fix:** Extend the stored terrain-cell schema with `'feature'`, `origin: z.literal('art').optional()` and `cover: z.enum(['half','threeQuarters']).optional()`. Keep `mapTerrainSchema` (runtime DM paint, battles.ts:407) and `battle-plan.ts:93` on the old enum on purpose. Add a round-trip test: derive output → `battleMapSaveSchema.parse` → `origin` and `feature` are kept.

---

## Important

### I1. The mask dedup cache can point a scene at a mask file the server already deleted
- **Where:** `lib/hooks/terrain/useTerrainSave.ts:34,57-68` (`uploaded: Map<hash,url>` lives as long as the hook) together with `art-service.ts:108-119,117-120` (masks missing from the new scene are deleted right after commit).
- **Failure:** Paint → save (mask content B → U1, cached). Paint → save (C → U2, server deletes U1). Undo back to B (tile diffs restore exact bytes) → save. The cache hits B → U1, so the scene now stores a deleted URL. The route only checks `ownedPath`, not existence. On the next open `useTerrainMasks` 404s and the editable scene is lost (the baked image survives).
- **Fix:** After a successful PUT, drop cache entries whose URL is not in the new `scene.masks` (the server releases exactly those). Simpler: keep the cache only for the duration of one `save()` call. Also clear `dirtyMasks` after a successful save (it is never cleared today).

### I2. The battle terrain PUT skips the guards that the legacy art PUT applies to the same `save`
- **Where:** `app/api/campaigns/[id]/maps/[mapId]/terrain/route.ts:47-65`, `art-service.ts:138-155`. Compare `app/api/campaigns/[id]/maps/[mapId]/art/route.ts:68-110`.
- **Failure:** (a) No `withStoredBackground`, so `save.map.background` is stored without the sniff check or external-URL mirroring. Linked battles copy a foreign URL, which is the exact thing that helper exists to prevent. (b) No `gridOf(body.save.map) !== gridOf(meta.header)` lock (`BATTLE_MAP_GRID_LOCKED`). (c) No `maxBytes` on `parseBody`, while a scene can legally carry 20k stamps and 2000×5000-point paths. (d) The `released` value from `saveMapTx` is thrown away, so a replaced background is never cleaned up.
- **Fix:** Mirror the art route: `parseBody(..., { maxBytes })`, the grid-lock check, `save = await withStoredBackground(body.save, id, meta.header.background)`, and `removeUnreferencedBackgrounds(released)` after commit.

### I3. The battle bake route does not check that `animUrl` is campaign-owned (Q3)
- **Where:** `app/api/campaigns/[id]/maps/[mapId]/terrain/bake/route.ts:36-37`. The world route checks it (world bake/route.ts:27-31).
- **Failure:** A DM can store any string as `animUrl`. The spec says it is public and served to players (part 3), so players' browsers would fetch an arbitrary external URL (IP leak, egress, oversized image). On rebake the old `animUrl` goes to `removeUnreferencedBackgrounds`. That is limited to the campaign prefix, so foreign files are safe, but a campaign mask URL passed as `animUrl` would get deleted. Only DMs can do this, so this is defense-in-depth rather than an exploit. It is a one-line fix and should match the world route.
- **Fix:** `|| (body.animUrl && !ownedBattleMapBackgroundPath(id, body.animUrl))` → 400.

### I4. Bake does not refresh the map queries, and battle bake bumps `mapVersion`, so the next battle save conflicts
- **Where:** `lib/hooks/terrain/useTerrainBake.ts:59-60` (only the terrain cache is updated). `lib/server/terrain/battle.ts:49-60` (`saveMapTx` with a changed background always bumps `mapVersion`). `battleBinding.announce` is a no-op.
- **Failure:** Battle: PUT (map version v→v+1, the hook invalidates battle-map queries), then bake (v+1→v+2, nothing invalidated). Whoever builds the next `battleSave` (part 3) or the legacy map editor still holds `expectedVersion = v+1`, so `saveMapTx` throws `BATTLE_MAP_CONFLICT`. `useTerrainSave` reports that as a terrain conflict, and the user sees "Reload" on every second save. World: DM-side world-map queries rely only on the Pusher round-trip.
- **Fix:** After a non-stale bake, invalidate `battleMapKeys.all(campaignId)` (battle) or the world map keys (world) inside `useTerrainBake`. Document in the contract that `battleSave` must be built from a fresh `mapVersion`.

### I5. Material textures load only once, so any material added in the session renders with the grey fallback
- **Where:** `components/terrain/editor/TerrainEditor.tsx:152-175` (`sentTextures` guard; keys come from the initial `base + materials`).
- **Failure:** The first material painted on a new scene, or any material not in the initial scene, never gets its texture uploaded. It shows the 1×1 grey `blank` (renderer.ts:132-146) in the editor **and in the bake**. Once C1 is fixed, this becomes the next thing every DM sees.
- **Fix:** Track the loaded texture keys and load the missing ones whenever `sceneDraft.materials` or `style` changes. `setScene` already merges textures additively.

### I6. In dev StrictMode the canvas ref is detached and re-attached, and `dispose()` loses the shared context, so the editor shows NoWebgl under `next dev`
- **Where:** `TerrainEditor.tsx:132-142` (callback ref disposes the old renderer and creates a new one on the same canvas). `renderer.ts` `dispose()` calls `WEBGL_lose_context.loseContext()`.
- **Failure:** React 19 StrictMode (on by default in the App Router) runs ref callbacks as attach → detach → attach on mount. The detach calls `dispose()` and loses the context. On re-attach, `getContext('webgl2')` returns the same lost context, shader compile fails, `createTerrainRenderer` returns null, and the component switches to `<NoWebgl/>`. Production builds are unaffected, but parts 2–4 develop in `next dev`. Confirm in dev; this was found by reading, not by running it.
- **Fix:** Don't call `loseContext()` in `dispose()` (deleting resources is enough). Or create and dispose the renderer in a `useEffect` keyed on the canvas element. Either way, recreating on the same canvas must work.

### I7. The mount contract is too narrow for parts 2–4 and will force core changes (Q7)
- **Where:** `useTerrainEditor.ts:41-50` (`TerrainToolDef.onPointer(phase, point)` only), `TerrainEditor.tsx:51-56` (`mount.{toolbarExtras, panels, extraTools, battleSave}`), `useTerrainSave`/`useTerrainBake` bound to a `TerrainOwnerRef` with a fixed `mapId`.
- **Gaps:**
  - Extra tools and panels can neither read nor change `sceneDraft`, nor push history. Paths, labels and fx (part 2), `cellOverrides` (part 3) and buildings (part 4) all need `updateScene(patch, { undoable })` plus a read of the current draft and `maskSet`, and possibly `paintMask` for river/road masks.
  - `battleSave: () => BattleMapSaveInput` takes no arguments, but mechanics must be derived from the current `maskSet` + `sceneDraft` at save time. It should be `(scene, masks) => BattleMapSaveInput | undefined`.
  - There is no "create the map on first save" hook. The spec has the world editor open before the `WorldMap` exists, but the owner ref needs a `mapId` up front. Needed: `owner` resolved lazily (`resolveOwner?: () => Promise<TerrainOwnerRef>`) or a `beforeSave` hook.
  - There is no `onSaved(record)` callback (parts need it to refresh their own views), and `onClose` fires only after a successful bake.
  - `panels` is a static ReactNode, so a panel cannot react to the selected tool or the draft unless it is a render function `(editor) => ReactNode`.
- **Fix:** Expose a small editor API object (`{ scene, maskSet, updateScene, pushHistory, paint, tool }`) to `extraTools[].onPointer`, `panels` (render-prop) and `toolbarExtras`. Change the `battleSave` signature. Add `resolveOwner`/`onSaved`. All of these are additive, so it is cheap to do now and costly to do three times in parallel worktrees.

### I8. Painting never lowers higher-z channels, so you can't paint a lower material over a higher one (plan-level issue)
- **Where:** `lib/utils/terrain/mask/brush.ts:71-74` (paint = `max` on its own channel only, which is exactly what the plan says). Z-order = order of first use (`useTerrainEditor.materialIndex`).
- **Failure:** Paint water (z 1), then grass (z 2) over the water edge, then try to paint water back over the grass. The water channel is already 255 underneath, grass stays on top, and nothing visible happens. Inkarnate-like painting means "the material I'm painting becomes visible". The only workaround today is the eraser, which clears every channel. Mechanics behave the same way (`dominantMaterial` picks the top z).
- **Fix (needs a ruling):** In paint mode, also subtract `amount` from channels with z > m in the dab, leaving lower channels as underlay for soft edges. Undo already snapshots the whole mask tile, so it holds when all touched masks are snapshotted. Add a test: "painting lower z over higher makes lower dominant".

---

## Minor

| # | Where | Issue → fix | When |
|---|---|---|---|
| M1 | `prisma/migrations/20270114000000_terrain_art/migration.sql:11` | `DEFAULT now()` vs Prisma's `DEFAULT CURRENT_TIMESTAMP`. Prisma treats both as `now()`, so no drift (see Q1). Optionally switch for a byte-identical file; it is not on main yet. | optional |
| M2 | `lib/constants/world.ts:12` | PNG is now allowed for every world upload kind. Scope it to a `kind:'terrainMask'` with its own prefix (`<campaign>/terrain/`), so masks can't become `WorldMap.imageUrl` and the prefix can be swept on delete (see Q2). | part 2 |
| M3 | `lib/schemas/terrain.ts:155-156` | `width`/`height` in the bake body are unbounded and written to `WorldMap`. Cap them at `WORLD_MAP_MAX_EDGE_PX` and check the pixel count. | before merge (1 line) |
| M4 | world/battle `terrain/route.ts` PUT | No check of `scene.mode` against the owner: the world route accepts a `battle` scene, the battle route accepts `world`/`location`. Battle `cols/rows` are not checked against the map. Add route checks. | before merge (cheap) |
| M5 | `useTerrainBake.ts:47-57`, `battle.ts`, `world.ts` | Uploaded WebP/anim files are orphaned on a stale or failed bake. Masks and anim leak when a `WorldMap`/`BattleMap` is deleted (the cascade drops the row, not the files). Use `discard-upload` on stale/failure; add mask cleanup to the map-delete paths. | part 2/3 |
| M6 | `useTerrainEditor.ts:197-204` | Each dab copies every tile under it (`snapshotTiles`) before checking the dedup key. A big brush allocates hundreds of KB per dab and causes GC jank. Check `state.tiles.has(key)` before `readTile`. | part 2 (perf) |
| M7 | `history.ts:17`, `useTerrainEditor.ts:299-303` | Scene entries hold whole `stamps` arrays and run `JSON.stringify` on every push (up to ~6 MB estimate per stroke with 20k stamps). Size estimate only; store deltas. | later |
| M8 | `useTerrainEditor.ts:138-156` | A material added on the first dab is not in history. Undo leaves an empty slot that counts toward the 16-material limit. | part 2 |
| M9 | `bake-size.ts:32`, `mechanics.ts:100` | `gridType:'square'` is hard-coded, so hex battle maps get the wrong bake size and edge mechanics. | part 3 |
| M10 | `lib/constants/terrain/index.ts` `getMaterial`, `schemas/terrain.ts:16,91` | Unknown material ids (from a branch whose material set isn't merged, or a removed id) throw, which crashes the editor texture loader and `deriveTerrainMechanics`. Validate ids against the catalog in the route, or fall back to `base`. | parts 2–4 |
| M11 | `TerrainEditor.tsx:96-102` | If `initialMasks` is missing while `initialScene.masks` is non-empty (failed mask load), the editor creates blank masks and Save overwrites the real ones. Refuse to open (or make it read-only) in that case. | before parts mount (1 line) |
| M12 | `TerrainEditor.tsx:151-197` + `handleSave` | Textures and stamp images load asynchronously. Saving before they finish bakes an image without stamps or textures. Wait on a "renderer ready" promise before baking. | part 2 |
| M13 | `TerrainEditor.tsx:334-338,317` | The conflict "Reload" (`window.location.reload`) throws away all unsaved work, and closing with `dirty` asks for no confirmation. | part 2 UI |
| M14 | `lib/api/terrain.ts:59` | Passes an identity translator to `uploadWorldMapImage`, so the raw Supabase message is used. It is not shown today (generic `saveFailed`). | later |
| M15 | `lib/server/terrain/__tests__/art-service.test.ts` | Mock-based (ledger ruling). CHECK, cascade, real `FOR UPDATE` and the hand-written SQL are not tested against Postgres. Run `prisma migrate deploy` on a clean Docker DB plus one real insert-both-FKs and one cascade, before the main push. | before main push |
| M16 | `lib/utils/terrain/mask/brush.ts:35-45` | NaN dab coordinates return a non-null NaN `DirtyRect`, which reaches `texSubImage2D(NaN…)`. Guard with `Number.isFinite`. Review Focus 4 (edges, huge radius) itself passes. | later |
| M17 | `png.ts:162-168` | The decoder does not check the IHDR compression/filter bytes (10, 11) or the CRCs. Fine for files we write; add the checks if foreign PNGs are ever imported (part 5). | part 5 |
| M18 | Task 11 | `docs/architecture/terrain.md`, the CLAUDE.md "Terrain" subsystem line, `docs/architecture/README.md` and `docs/STATUS.md` are not in the diff yet (plan T11 step 5). | before merge |

---

## Triage of deferred minors (ledger)

| Ledger line | Ruling |
|---|---|
| T3-4: scatter density semantics must match UI | **Can wait → part 2.** `density` = packing fraction; the BrushOptions label and hint must say so when the stamp brush is tuned live. |
| T5: feature tooltip i18n keys | **Resolved** in T10 (`battle.map.featureTitle.*`, `grid-style.ts` `featureTitle` + test). But see **C2**: feature cells can't be saved yet. |
| T5: battle stamps don't feed blocked/sight | **Can wait → part 3** (battle mode owns stamps-as-obstacles). |
| T9: `image/png` for all world uploads + bucket mime config | **Acceptable for merge; scope it in part 2** (M2). No deploy step: `ensureBucket` calls `updateBucket` with the new `allowedMimeTypes` on the first ticket per server instance (lib/supabase/buckets.ts:24-27). |
| T9: battle PUT brief dropped; save hook should invalidate battle-map queries | **Half resolved.** `useTerrainSave` now invalidates `battleMapKeys.all` after a battle save (useTerrainSave.ts:82-85), so dropping the brief is fine. The **bake** path still doesn't invalidate → **I4, must fix before merge**. |
| Simplify: battle bake lacks animUrl ownership check | **Must fix before merge** (I3, one line). |

---

## Review Focus verdicts

1. **Two-tab conflict → 409: PASS.** `saveTerrainTx` locks the map row, then compares `expectedSceneVersion` with `old?.sceneVersion ?? 0` (art-service.ts:87-91). Two concurrent first saves are serialized by the row lock; the second sees v1 and gets 409, with the unique index as a backstop. Tested (mocked). Note: on battle, a `saveMapTx` `BATTLE_MAP_CONFLICT` also surfaces as `conflict` in the UI. Acceptable, but see I4.
2. **Stale bake ignored: PASS.** `<` → `{stale:true}` with no writes, `>` or no row → 409, inside the same locked transaction. The client skips the cache update on stale (useTerrainBake.ts:59). Caveat: the uploaded files are orphaned (M5).
3. **Empty/new scene without masks: FAIL in the editor flow** (pure modules pass). `cellCoverage`/`dominantMaterial` handle 0 masks, `loadMaskSet([])` → null, and the editor creates ≥1 mask. But the renderer gates layers on `scene.masks` URLs, so a new scene renders and bakes base only (**C1**).
4. **Brush near the edge / huge radius: PASS.** Clipped bounds, `!(radius > 0)` guard, the loop limited to the canvas, and tests for both cases. NaN input is not guarded (M16).
5. **Undo after budget overflow: PASS.** `push` evicts from the front until `bytes ≤ budget`. An oversize single entry evicts everything including itself; the current mask is never touched (the diff is already applied). Tested.

---

## Answers to the specific questions

**Q1. Migration vs. Prisma.** Matches: column names/types/nullability/order, `TEXT` PK named `terrain_art_pkey`, unique indexes `terrain_art_{world,battle}_map_id_key`, FKs `terrain_art_{world,battle}_map_id_fkey` with `ON DELETE CASCADE ON UPDATE CASCADE` (Prisma's default `onUpdate` for these relations), `scene_version INTEGER NOT NULL DEFAULT 1`, `updated_at TIMESTAMPTZ(6)`. The only textual difference is `DEFAULT now()` vs Prisma's `DEFAULT CURRENT_TIMESTAMP`. Prisma's introspection and diff treat both as `@default(now())`, so `migrate diff` stays clean. The repo already has `20261207000000_skill_tree_progress` with `DEFAULT now()`. Prisma doesn't track the CHECK constraint or RLS, so they cause no drift. `updatedAt` has no `@updatedAt`; the service sets it manually (art-service.ts:101,185), same as `BattleMapArt`. No blocker; M1 is optional. Verify on a clean DB per M15.

**Q2. `image/png` for all world uploads.** Acceptable for this merge. The bucket allowlist updates itself (`ensureBucket` → `updateBucket`), so there's no manual Supabase step. Side effects: unit/spell/location/map uploads now accept raw PNG (the 20 MB cap still holds; PNG decompression bombs are a theoretical DM-only vector), and a mask URL passes `ownedWorldMapPath` so it could be set as `imageUrl` (self-harm only). Scope it to a dedicated `terrainMask` kind and prefix in part 2 (M2), which also gives a sweepable prefix for M5.

**Q3. Battle bake without the animUrl check.** Low real-world severity (DM-only, deletion limited to the campaign prefix), but players will load `animUrl` in part 3, so foreign URLs must be blocked like everywhere else. → I3, fix before merge.

**Q4. Concurrency.** save↔bake: serialized by the owner row lock, with correct stale/409 semantics. Battle PUT ↔ other map saves: the PUT locks `battle_maps` first, then `terrain_art`, then `saveMapTx`'s versioned `updateMany`. Other writers (`maps/[mapId]` PUT, legacy art PUT) never touch `terrain_art` and either lock the same row first or use the versioned `updateMany`, so there's no lock-order cycle and no silent overwrite. Real issues: (a) bake bumps `mapVersion` without invalidating clients (I4); (b) the legacy art PUT on a map that has `terrain_art` will overwrite `header.background` with the legacy bake, leaving `terrain_art.baked_url` stale. That's a part 3 concern; the part 3 battle editor should hide the legacy art mode once a terrain row exists. (c) A world PATCH of `imageUrl` during an in-flight bake gets replaced, and the uploaded image is released by the bake. Expected "terrain wins" behavior; mention it in terrain.md.

**Q5. Masks not served to players: PASS.** Both GET routes are DM-only (`withDM` in world terrain/route.ts:19, `requireDM` in battle terrain/route.ts:27-33). No other code reads `terrainArt` (grep: only `lib/server/terrain/*`), world and battle map reads don't include the relation, `publishWorldChanged` sends only ids, and the bake/PUT responses go only to the DM. The files sit in public buckets under unguessable 32-hex names, the same model as existing map images.

**Q6. PNG encoder/decoder: correct.** CRC-32 uses table polynomial 0xEDB88320, init/final XOR 0xFFFFFFFF, and covers type + data (png.ts:17-37). `CompressionStream('deflate')` produces a **zlib-wrapped** stream (RFC 1950), which is exactly what IDAT needs (not `deflate-raw`), and `DecompressionStream('deflate')` matches. IHDR is 8-bit RGBA (`8,6,0,0,0`), and each row is prefixed with filter byte 0. The decoder handles filters 0–4 with the correct Paeth tie-breaking (a, then b, then c) and the floor average, uses 0 for out-of-image neighbours, concatenates multiple IDATs, checks length, and rejects interlaced or non-RGBA8 input. Gaps (no CRC verification, compression/filter bytes 10–11 unchecked) are M17.

**Q7. Contract for parts 2–4.** `useTerrainScene` (`{record, masks, masksError, isLoading}`), `useTerrainSave` (`{save, saving, conflict}`) and `useTerrainBake` (`{bake(record, renderer, masks), phase, retry}`) are fine as shapes. The prompt mentions `toolbarExtras`/`panels` as props; they actually sit under `mount`, which is fine. What will force core changes: the extension surface (I7: tools and panels can't touch the draft or history, `battleSave` has no inputs, no create-on-first-save, no `onSaved`), z-order painting (I8), and texture loading (I5). Fix these before forking the parts.

---

## Declined to judge

- WebGL shader visuals (coast, rock, ink, shadow) and performance on weak devices: per plan, judged live in part 2.
- Stamp catalog content and stamp generation (empty `STAMP_DATA`): part 5, per ledger ruling.
- `fromMapArtScene` conversion of legacy battle scenes, the battle generator, world/location generators and diversity tests: parts 2–4 per spec §5.
- Live verification on a deployed preview (global CLAUDE.md rule): not possible for a read-only review, and no mode mounts the editor yet. Part 2 is the first live check.
- whats-new entry and onboarding hint: added when the first user-facing mode mounts (part 2).
- Hand-written route tests vs. a real DB: covered as M15; not re-judging the ledger ruling itself.

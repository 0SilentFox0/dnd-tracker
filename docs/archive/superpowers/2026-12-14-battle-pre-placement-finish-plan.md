# Battle pre-placement finish (S6-b) — plan

Spec: `docs/archive/superpowers/2026-12-14-battle-pre-placement-design.md` + architecture `docs/architecture/battle.md` ("Розстановка до старту"). Binding extra requirement: start zones must work on library and generated maps, not only own maps.

## Global Constraints

- Ratchets only shrink; never `--allow-growth` without a stated reason in the report. Comments English, minimal; no Cyrillic in code (texts in `messages/{uk,en}/*.json`, both locales).
- Components/`app/**` never import `@/lib/api/*`; logic in hooks. Reuse `startZonesSchema` from `lib/schemas/battle-starts.ts`.
- Anything players receive (GET/SSR/delta/`toBattleResponse`/`publicMap`/`redactDeltaForPlayers`) must NOT contain `starts` or `startZones`.
- Library map save (`headerSchema` in `lib/schemas/battle-maps.ts`, `useSaveMapToLibrary`) must keep stripping `startZones`: zones belong to the battle, never to the library record.
- No full test suite. Run `pnpm test:related <files>`, `pnpm exec eslint --fix <files>`, `pnpm cycles`, `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit` (tsc only at the end of a task). Never two heavy jobs in parallel. Commit with trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Verify every design assumption by reading the code; report deviations.

## Task 1: Server — zones for linked (library/generated) maps + shared tile decoder

Design:
- `createBattleSchema`/update schema: optional top-level `startZones` (`startZonesSchema`), allowed together with `mapId`; with inline `map` zones stay inside `map` (reject top-level `startZones` + `map` together, or ignore — pick the simpler, ledger it).
- `lib/server/battles/record-service.ts`: create with `mapId` writes `{ ...linked.header, startZones }` into `BattleScene.map` (the column holds the battle header, separate from the library record). PATCH (rebind, re-pin version, zones-only change) must keep/replace/remove `startZones` in the battle header; `mergeLibraryHeader`/`headerForOtherMap`/`pruneOutOfBounds` (in the map-header helpers imported near line 44) must neither silently drop nor invent foreign zones; when map dimensions change, out-of-bounds zones are clipped/dropped on the server exactly like the client does (reuse the shared clip util if one exists in `lib/utils/battle/`).
- Read side: `lib/server/battles/store/load-battle.ts` `effectiveMapOf` must give DM the `startZones` for linked battles (check `composeEffectiveMap`); players unchanged (stripped). `startZones` still cleared from the scene on battle start.
- Dedupe: `load-battle.ts` has its own copy of `decodeTileLayers`/`TILE_PROPERTIES`/`hasTileChunks`; switch to `lib/utils/battle/tiles/decode-layers.ts` (behavior identical; compare the two char by char and report any difference).
- Tests (sibling `__tests__/`): create mapId+startZones → battle header has zones, library record does not; PATCH changes/removes zones; rebind/resize clips invalid zones; player response has no zones/starts (GET/SSR/delta); DM edit-mode read of linked battle returns zones; at least one test that library map save still carries no zones.

## Task 2: Client — zone editing on library/generated maps + small fixes c, d, e

- `useBattleForm`: for a library map send `startZones` beside `mapId`. `useBattlePlacementMap` / `BattleSetupForm`: enable `ZoneToolbar` for library/generated maps too; remove the `zones.libraryOnly` hint (and its i18n keys in both locales) and the `setZones: undefined` branch. Form-state `startZones` (`useBattleMapEditor` reducer) lives apart from the library map and resets only on size/background change or choosing another map. Edit mode of a linked battle loads its zones into the form.
- c) Library maze map: do not show the "Розстановка" tab until the map has loaded (`hasMapMode(null)` is false while loading), without losing `starts`.
- d) "Auto place" must be disabled (with an explanatory hint, i18n both locales) until tiles/map in `useBattlePlacementMap` are loaded, so nobody lands on a wall.
- e) uk `announce.cell` in `messages/uk/battleSetup.json` lost the word «Клітинка»; restore screen-reader context while staying within the uk budget for route `[id]/battles` in `lib/i18n/test/route-budgets.ts` (raise the ratchet only with a stated reason; prefer shortening other text).
- Tests: payload test of the form (library map sends `startZones`+`mapId`, no `map`), zone toolbar visible for library map, tab hidden until map loaded, auto-place disabled while loading.

## Task 3: Placement UI minors a, b

- a) HP bar / hover tip on placement filler tokens: add a minimal flag in `look`/`view` for `BattleMap` → `MapStage` → `MapTokensLayer` that skips `MapTokenHud`; only `PlacementStep` turns it on. Test.
- b) Keyboard path for zones in zone mode: cursor with arrow keys, Enter fixes corner A, second Enter corner B → rectangle through the same `fromCells` logic, Esc cancels the draft; `aria-live` announcements (i18n both locales); test. Do NOT do select-then-drag → drag-from-first-press; no Cyrillic literals in `PlacementStep.zones.test.tsx`.

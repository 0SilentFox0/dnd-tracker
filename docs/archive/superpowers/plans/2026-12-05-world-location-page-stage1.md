# World location page — stage 1 (skeleton)

Spec: `docs/superpowers/specs/2026-12-05-world-location-page-design.md`. Stages 2–4 get their own plans after stage 1 merges.

Rules: new branch `feat/world-location-page` in its own worktree; Sonnet implements, one final Opus review; agents do not run the full suite, only `pnpm test:related` / `eslint --fix` per folder; the full `pnpm test:run` once before merge. Test-first for the pure parts.

## Task 1 — schema and types
- `prisma/schema/core.prisma`: model `WorldLocationPage` per spec (`lore`, `facts`, `inside` default empty RichDoc, `version` default 1). Relation on `WorldMarker` (`locationPage`).
- Migration via `pnpm exec prisma migrate dev --name world_location_page`; add `ENABLE ROW LEVEL SECURITY` by hand. Expand-only.
- `types/world-location.ts`: `LocationPage`, `LocationPageForPlayer`, `LocationFacts`; reuse `RichDoc` from `types/scenario.ts`.
- `lib/constants/world.ts`: `LOCATION_BANNER_*` limits next to the existing world upload constants.

## Task 2 — pure logic (tests first)
- `lib/utils/world/strip-secrets.ts`: `stripSecrets(doc: RichDoc): RichDoc` removes text nodes carrying the `secret` mark (and empties left behind). Tests: nested lists, tables, callouts, mention nodes, a doc with only secrets, no mutation of input.
- `lib/utils/world/location-page-view.ts`: `toPlayerPage(page)` strips secrets from `lore`, `facts.text`, `inside` and drops `battleIds`, `trackIds`, `rollTables`. Test: JSON-walk assertion that no `secret` mark and no DM-only key survive.
- Zod schemas `lib/server/world/location-page-schema.ts`: PUT body (`expectedVersion`, partial fields, banner URL must belong to the world bucket).

## Task 3 — API
- `lib/server/world/location-page-handlers.ts`: `getLocationPage(ctx)` (DM full; player via `toPlayerPage` and only if the marker is visible per `buildWorldView` rules, else 404), `putLocationPage(ctx)` (upsert; `expectedVersion` mismatch → 409 with current version; DM only).
- `app/api/campaigns/[id]/world/markers/[markerId]/page/route.ts`: thin; `loadOwned` for cross-campaign 404/403; Ukrainian error texts from `lib/constants/api-errors.ts`.
- Extend `/world/upload-url` with `kind: "location"` (same bucket logic, new path prefix).
- Tests: DM read/write, player read without secrets, player blocked on a fogged marker, 409, other campaign's marker.
- `lib/api/world.ts`: `getLocationPage`, `saveLocationPage`, `uploadLocationImage` (modelled on `uploadWorldMapImage`).

## Task 4 — hooks
- `lib/hooks/world/keys.ts`: `locationPageKeys.detail(campaignId, markerId)`.
- `useLocationPage` (TanStack query, `staleTime` long, no polling), `useLocationPageDraft` (autosave debounce, `expectedVersion`, conflict state; copy the shape of `useScenarioDraft` rather than importing scenario internals if they are not generic), `useLocationImageUpload`. Export through the folder `index.ts`.
- dom tests: autosave debounce, conflict surfaces, read-only for players.

## Task 5 — editor image insert
- `components/world/location/LocationRichEditor.tsx`: wraps `RichTextEditor`; compact toolbar built from `HudIconButton` (heading, list, table, secret, read-aloud, callout, image, mention).
- Image command inserts the existing `ScenarioImage` node (`src`, `alt`, `caption`) after upload via `useLocationImageUpload`; render through `OptimizedImage`/`next/image`.
- Does not change `ScenarioToolbar` or scenario behaviour.

## Task 6 — window UI
- `LocationPageDialog` (ResponsiveDialog + HUD), `LocationBanner` (banner dropzone for DM via the `MapFileDropzone` pattern, name, icon), `LocationTabs` with Lore active and Facts/Inside as disabled placeholders hidden behind a stage flag until stage 2, `LocationLoreTab` (DM editor / player read-only through `ScenarioRichText`).
- Open it from `MarkerBubble` "more" (`useOpenMarkerDetails`) for DM and player; keep the existing side panel reachable.
- i18n keys in `messages/{uk,en}/world.json`; no Cyrillic in code. Keep each file under the file-size ratchet.

## Task 7 — wrap-up
- `docs/architecture/world-map.md` section "Location page"; `docs/STATUS.md`.
- `lib/onboarding/whats-new.ts` entry + `whatsNew.<id>` keys in both locales; help article.
- `pnpm cycles`, ratchet tests, `pnpm exec eslint --fix` on touched folders; full `pnpm test:run` once; `/simplify` on the branch diff (1–2 agents); one Opus review.

## Verification (stage 1)
Deploy the branch preview; with the DM account create a location with banner, lore containing a secret, a table and an image; with the player account confirm the secret text is absent from the rendered window and from the network response; open the same page in two tabs and confirm the 409 conflict handling. If the preview is not deployed, report that instead of claiming done.

## Cost
Roughly: tasks 1–3 one Sonnet dispatch, tasks 4–6 one or two, task 7 plus review one Opus pass. Check `/usage` before starting.

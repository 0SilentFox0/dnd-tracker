> **Roll tables were dropped by owner decision; every roll-table item below (a, `RollTableBlock`, `rollTables`) is void. The DB column `rollTables` stays unused.**

# World location page — stage 3 (battles, music, roll tables) + tails of stages 1–2

Spec: `docs/superpowers/specs/2026-12-05-world-location-page-design.md`. Branch `feat/world-location-stage3`, worktree `../dnd-tracker-loc3`. No push; merge to local main only.

## Decisions (owner delegated)

- (a) Roll tables: a table = `{ id, title, rows[] }` (type already in `types/world-location.ts`). "Roll" picks a random row, shown as plain text next to the table, DM only; no 3D dice, nothing is sent to players.
- (b) "Launch battle" binds EXISTING battles (picker); the button runs the same flow as the scenario `runBattle` (start if prepared + show `battle` command). No new battle is created, no back-link on the battle.
- (c) "Play track" = show audio command `{action:'audio', command:{action:'play', trackId}}` via `useShowControl` (same as `playSectionTrack`).
- (d) Players never see `battleIds|trackIds|rollTables` nor names of attached battles/tracks. Already guaranteed by `LocationPageForPlayer` + `toPlayerPage` (it whitelists fields); stage 3 adds the JSON-walk test.

## Reuse

| Need | Existing |
| --- | --- |
| Battle picker | `components/scenario/editor/dialogs/BattlePickerDialog.tsx` (props `campaignId/open/onOpenChange/onPick`), `useBattleBriefs` |
| Track picker | `components/scenario/editor/dialogs/SectionTrackDialog.tsx` → `TrackPicker`, `useTracks` |
| Launch battle | `battleRun` mutation inside `lib/hooks/scenario/useScenarioPlay.ts` (`startBattle` + `control.send({action:'battle'})`) → EXTRACT to `useBattleLaunch(campaignId, control)` in `lib/hooks/battles` (or `show`), used by both; `battleAction`/`rowBattleState` in `lib/utils/scenario/play` |
| Play track | `useShowControl` (`lib/hooks/show`) |
| Draft/autosave | `useLocationPageDraft` (extend `LocationDraftValues` with `battleIds`, `trackIds`, `rollTables`) |
| Save schema | `location-page-schema.ts`, `location-page-handlers.ts` (`withDM`, `ownedLocationPath`), `location-page-store.ts` (`toData`) |
| Inside tab | `components/world/location/inside/LocationInsideTab.tsx` (DM block goes here, only when `onChange` is set) |
| Briefs/tracks ownership | prisma `battle`/`campaignTrack` queries scoped by `campaignId` |

Not present, so new: `LocationBattleTrackBlock`, `RollTableBlock`, id-ownership validation, `useBattleLaunch` extraction.

## Tasks

**T1 — server + types.** PUT schema accepts `battleIds` (max 20, unique cuids), `trackIds` (max 20), `rollTables` (max 10 tables, title ≤ 80, rows ≤ 50, row ≤ 300; ids unique). Handler verifies every battle/track id belongs to the campaign (one `count` per kind; mismatch → 400 `API_ERRORS` new key `WORLD_LINK_FOREIGN` with Ukrainian text in `lib/constants/api-errors.ts`). Store `toData` writes them (`rollTables` via `jsonField`). Tests: schema limits, foreign id rejected (IDOR), 409 unchanged, **JSON-walk test**: player GET response contains none of the keys `battleIds`, `trackIds`, `rollTables` at any depth (use a page with all three filled).
**T2 — hooks.** Extend draft values; `useBattleLaunch` extraction (behaviour of scenario play unchanged, its tests stay green); `useLocationLaunch` (or inline in the block hook) = battle launch + `control.send` audio play; briefs/tracks lookups by id for names (`useBattleBriefs`, `useTracks`, only enabled for the DM and when the Inside tab is open).
**T3 — UI.** In `components/world/location/inside/`: `LocationBattleTrackBlock` (two lists with name + status, add via the pickers, remove ×, per-row "Launch"/"Play"), `RollTableBlock` (add/rename/edit rows textarea one-per-line, delete, "Roll" button → result text). Rendered only for the DM (`onChange` present). Keep components small (file-size/props-budget ratchets); group props into objects. Missing battle/track (deleted) shows a muted "missing" chip and can be removed.
**T4 — i18n/help.** Texts in lazy namespace `worldLocation` (uk+en parity). Do NOT raise route i18n budgets: if a budget test fails, stop and report the overage. Extend body of the existing `2026-12-05-location-page` whatsNew entry in both `messages/*/whatsNew.json` (no new entry); help article `help.json` mention battles/music/roll tables. Align help tab name with the UI (tail 3).

**Tails (same branch, separate commits):**
- **L1 stale cache.** Saving a scenario page must invalidate `locationPageKeys` for the campaign (the Scenes tab lists scenario back-links); find the scenario save mutation (`lib/hooks/scenario`) and invalidate `locationPageKeys.all(campaignId)` (add a factory entry if missing). Test.
- **L2 storage cleanup.** `discardUnusedLocationFile` must also treat a file as used if any page of the campaign references it in `lore`/`facts.text`/`inside` image `src` (e.g. `prisma.worldLocationPage.count` with `lore|facts|inside` `string_contains` on the URL path, or load JSON and walk). PUT handler: collect image srcs of the previous docs minus the saved docs and discard those (owned path only, errors swallowed like banner/gallery). Tests: removed inline image is deleted; image still used in another page/field is kept.
- **L3 help wording.** `help.json` uk+en: tab name must match the UI label (check `worldLocation`/`world` tab labels).
- **L4 GET double read.** `getLocationPageHandler` reads the marker twice (`ownedMarker` + `readLocationMarkerRow`) and a non-zone point may load all map markers. Remove the duplicate read; only if behaviour stays identical and tests prove it. Skip with a note if risky.

## Constraints

Comments English, minimal. Agents run only `pnpm test:related <files>` and `pnpm exec eslint --fix <files>`; tsc only via `NODE_OPTIONS=--max-old-space-size=8192 node node_modules/typescript/bin/tsc --noEmit`. Check `ps -Ao pid,pcpu,command -r | grep -E "tsc|vitest|eslint|next"` before heavy commands. Commit author `viksam8000@gmail.com` (`git -c user.email=viksam8000@gmail.com`), message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Never push.

## Finish

`pnpm cycles`, `pnpm test:ratchets`, full `pnpm test:run` once, `/simplify` (1 agent), one Opus review (focus: leak of battleIds/trackIds/rollTables to players, IDOR on ids, version locking, i18n pack), update `docs/architecture/world-map*.md` + `docs/STATUS.md`, local live check, merge to local main, archive spec+plan.

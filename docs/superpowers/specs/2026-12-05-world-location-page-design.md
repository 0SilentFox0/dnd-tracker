# World location page — design

Status: draft for review (2026-12-05). Stages 1–4; the implementation plan covers stage 1 only.

## Goal

Click any point or zone on the world map → a large window: banner/photo, location name, and tabs **Lore / Facts / Inside**. The DM fills it in a full rich-text editor (images, tables, every scenario tool) with battles and music attached. Players see the same window, minus secrets and DM-only blocks. Goal: close every "how do I fill the map" question for the DM.

## Decisions (agreed with the owner)

- Storage: a separate table `WorldLocationPage`, 1:1 with `WorldMarker` (not a JSON column on the marker: that would ride along with every `/world/view` and blow the egress budget).
- Visibility: every tab is visible to players; secrets are the inline `secret` mark (as in the scenario) and are stripped on the server.
- Facts: structured (template per location kind + tags + key/value fields + free rich text). Inside: auto-collected existing entities + manual rich text.
- Battle/music: manual buttons for the DM only; nothing triggers automatically.
- Extra ideas, all accepted: scenario back-links, gallery, ~~roll tables (dropped in stage 3)~~, "Show to players" on `/show`, location templates, AI draft, player notes in the window.

## Reuse (what is not rewritten)

| Need | Existing |
| --- | --- |
| Rich text editor | `components/scenario/editor/rich-text/{RichTextEditor,extensions}.ts(x)` (Secret, ReadAloud, Callout, TableKit, Mention) |
| Read-only rich text | `components/scenario/page/ScenarioRichText.tsx`, `.sb-editor` styles |
| Autosave + conflicts | pattern of `lib/hooks/scenario/useScenarioDraft.ts` (`expectedVersion`, `SCENARIO_AUTOSAVE_MS`) |
| Mentions | `useMentionSearch`, `useAutoMentionIndex`, `MENTION_TYPES` |
| Pickers | `BattlePickerDialog`, `useBattleBriefs`, `MarkerPickerDialog` |
| Image upload | `uploadWorldMapImage` (`lib/api/world.ts`), `/world/upload-url`, `/world/discard-upload`, `useWorldMapUpload`, `MapFileDropzone` |
| Image display | `OptimizedImage`, `ImageZoomDialog` |
| Window/UI | `components/ui/{responsive-dialog,tabs,disclosure}`, `components/hud/*` |
| Entry point | `MarkerBubble` "more" → `useOpenMarkerDetails` |
| Player filter | `buildWorldView` / `sanitizeDmDetail` (`lib/utils/world/player-view.ts`) |
| Related data | `WorldNote`, `WorldMarker.quests`, `WorldEnemyPin`, nested `WorldMap`, scenario rows with `marker`, tracks (`lib/api/tracks.ts`) |

New because absent: an image-insert command in the editor (the `ScenarioImage` node exists, the insert UI does not), the page model, fact templates, ~~the roll-table block~~ (dropped).

## Data

`WorldLocationPage` (expand-only migration, `ENABLE ROW LEVEL SECURITY`):

- `markerId` unique FK → `WorldMarker` (cascade)
- `bannerUrl`, `gallery` Json
- `kind` (template key)
- `lore` Json (RichDoc)
- `facts` Json `{ tags: string[], fields: {key,value}[], text: RichDoc }`
- `inside` Json (RichDoc)
- `battleIds` String[], `trackIds` String[], `rollTables` Json (unused/legacy: roll tables were dropped, the column is kept)
- `version` Int, timestamps

Types in `types/world-location.ts`; Zod schemas next to the handlers.

## API

Route → `lib/api/world.ts` → hook → types.

- `GET|PUT /api/campaigns/[id]/world/markers/[markerId]/page`. PUT takes `expectedVersion`, 409 on conflict. Handler in `lib/server/world/location-page-handlers.ts`, thin `route.ts` (`parseBody`, `requireCampaignAccess`/`requireDM`, `loadOwned`).
- Player GET goes only through the `buildWorldView` filter: strip `secret` fragments from `lore`, `facts.text`, `inside`; drop `battleIds`, `trackIds`; same fog/layer/`alwaysVisible` checks as markers.
- Banner and in-text images reuse `/world/upload-url` with a new `kind`.
- "Inside" auto-collection: `lib/utils/world/location-inside.ts` (nested map, points inside the zone polygon, quests, enemy pins, scenario back-links). Returned inside the GET response, no extra requests (egress).
- AI: a row in `AI_TOOLS` for read and draft (drafts only via `ai_proposals`).

## UI (`components/world/location/`)

`LocationPagePanel` (ResponsiveDialog + HUD), `LocationBanner`, `LocationTabs`, `LocationLoreTab`, `LocationFactsTab` (templates in `lib/constants/world-location-templates.ts`), `LocationInsideTab` (auto sections, manual text, DM block with battles/tracks), `LocationGallery`, `LocationRichEditor` (wrapper over `RichTextEditor` with a compact toolbar: heading, list, table, secret, read-aloud, callout, image, mention).

Hooks in `lib/hooks/world/` (`useLocationPage`, `useLocationPageDraft`, `useLocationImageUpload`), keys in `keys.ts`. Components never import `lib/api`. The window opens from the "more" button of `MarkerBubble` for DM and players (players: read-only). The "where next" list stays as is.

i18n in `messages/{uk,en}/world.json`, plus whatsNew and a help article. Comments in English.

## Stages

1. **Skeleton** — migration + RLS, GET/PUT, window, banner upload, Lore tab with rich editor and image insert, server-side secret stripping, opening from the bubble.
2. **Facts + Inside** — fact templates/tags, auto-collection, manual text, gallery, back-links.
3. **Battle and music** — DM block, `BattlePickerDialog`, track picker, launch/play buttons (roll tables dropped).
4. **Ideas** — "Show to players" on `/show`, location templates, AI draft, player notes in the window.

## Testing

- unit: secret stripping in the player response (no leak via lore, facts.text, inside), DM-only fields absent for players, `expectedVersion` → 409, inside auto-collection, templates, Zod.
- dom: tabs, draft/autosave, read-only player mode.
- ratchets: i18n parity, file-size, props-budget, cycles, raw-controls, system-literals.
- live: dynamic stage per CLAUDE.md, DM and player accounts, secret absent from network responses, battle/track launch, version conflict across two tabs. If the stage is not deployed, say so.

## Risks

- Secret leak is the main risk: every player path must go through one filter; add a test that walks the response JSON for any `secret` mark.
- Editor image insert is new work in a shared editor: keep the command behind the location toolbar so scenario behaviour is unchanged.
- File-size and props-budget ratchets: split components early.

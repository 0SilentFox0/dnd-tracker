# Script archive

One-off scripts that have done their job. They are kept as a record of what changed the data or the code; do not run them again. They still compile, lint and run their tests like the rest of `scripts/`.

A script moves here only with evidence that it ran where it had to (docs, git log). A backfill nobody can confirm stays in `scripts/db`.

| Script | What it did | When |
|---|---|---|
| `db/expand-ai-token-scopes.ts` | Gave API tokens with the `ai` scope every `*:read` scope | Production, 2026-11-19 |
| `db/backfill-inspiration-ext.ts` | Copied the inspiration column into the `ext` slot of the character; the column is dropped since | Production, 2026-11-19 (no rows to write) |
| `db/backfill-morale-ext.ts` | Copied the morale columns of units and templates into `ext`; the columns are dropped since | Production, 2026-11-19 (612 units, 153 template units) |
| `db/backfill-skill-tree-progress.ts` | Copied skill tree progress from the character column into its own table; the column is dropped since | Production, 2026-11-19 (8 rows) |
| `db/backfill-morale-cap-ext.ts` | Copied the morale cap of participants in active battles from the snapshot into the module's `ext` entry | Production, 2026-12-03 (23 of 23 rows) |
| `db/end-active-battles.ts` | Completed battles that were still active, the same way as the DM's button | Production, 2026-11-19 |
| `demo/retire-shared-demo.ts` | Removed the old shared demo campaign; accounts have personal copies instead | Production, 2026-12-06 |
| `i18n/api-errors-to-keys.ts` | Turned the texts of `API_ERRORS` into `errors.*` keys | Codemod, 2026-10-28 (363c90213) |
| `codemods/gold-to-ds.ts` | Rewrote unambiguous `hud-gold` classes to design-system classes | Codemod, 2026-11-25 (5f38ed615) |
| `spikes/grid-detect-spike.mts` | Tried to detect the grid of a map image; the idea was put off (`docs/superpowers/research/2026-11-14-grid-autodetect-spike.md`) | Research, 2026-11-14 |
| `spikes/map-grid-render/` | Measured how the battle map grid renders at different sizes (`docs/superpowers/research/2026-11-14-map-grid-render-spike2.md`) | Research, 2026-11-14 |

A script that imports a rule system has to stay under `scripts/templates/systems/<id>/` (ESLint `systems/zone`), so the finished ones are archived there, in `scripts/templates/systems/wfrp/archive/`. A production dry run on 2026-12-10 found nothing left to write for all three:

| Script | What it did |
|---|---|
| `backfill-spell-missile.ts` | Moved seeded Grim spells to the current damage schema (`damageBonus`, `casting.magic.missile`) |
| `backfill-talent-stats.ts` | Added `talentStats` to heroes whose bought talents change their characteristics |
| `backfill-lore-picks.ts` | Added to `knownSpells` the lore spells that a hero used to get only in battle |

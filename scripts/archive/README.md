# Script archive

One-off scripts that have done their job. They are kept as a record of what changed the data or the code; do not run them again. They still compile, lint and run their tests like the rest of `scripts/`.

A script moves here only with evidence that it ran where it had to (docs, git log). A backfill nobody can confirm stays in `scripts/db`.

| Script | What it did | When |
|---|---|---|
| `db/expand-ai-token-scopes.ts` | Gave API tokens with the `ai` scope every `*:read` scope | Production, 2026-11-19 |
| `i18n/api-errors-to-keys.ts` | Turned the texts of `API_ERRORS` into `errors.*` keys | Codemod, 2026-10-28 (363c90213) |
| `codemods/gold-to-ds.ts` | Rewrote unambiguous `hud-gold` classes to design-system classes | Codemod, 2026-11-25 (5f38ed615) |

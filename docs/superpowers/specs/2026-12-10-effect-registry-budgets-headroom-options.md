# Effect registry budgets: headroom options and p12 trial merge (2026-12-10)

Status: options only, for the owner. Nothing here is implemented. Raising any limit or changing the public OpenAPI contract needs the owner's explicit "yes".

## Problem

A new effect field (or kind) grows two measured artifacts, so every effect addition eats a shared margin:

| Artifact | Limit | Measured (branch) | Headroom |
|---|---|---|---|
| `content_schema(kind: "abilities", effectKind: "flag")`, largest kind schema | `AI_LIMITS.schemaToolChars` 18_600 | 18_089 | 511 chars |
| `buildOpenApi()` JSON | `OPENAPI_MAX_CHARS` 233_700 | 233_142 | 558 chars |

OpenAPI B.2 (dedupe inline `SpellEffect*` copies against `Effect.*`) was measured: no gain, so it gives no relief.

## Options

### A. Keep the limits, split the flag schema per flag subset (recommended)
`content_schema(kind: "abilities", effectKind: "flag", flagGroup: "<group>")` (or a `flagKind` parameter) returns only the subset of the `flag` union that the group names; the unscoped `flag` call returns a stub listing the groups, as `Effect`/`Condition` already do.
- Cost: moderate. One new optional arg on `contentSchema`, group manifest next to the registry, a stub for `flag`, tests. No new limit. The largest kind schema drops from ~18 K to a few K, so `schemaToolChars` could then be lowered (ratchet shrinks).
- Contract impact: AI tool only (`content_schema` gains an optional arg; the unscoped `flag` answer changes from full schema to stub plus group list). The public OpenAPI document is unchanged. The MCP and chat tool descriptions need one line each.
- Does not help OpenAPI headroom.

### B. Serve the flag union as a separate OpenAPI component or URL
Move the `Effect.flag` union (and per-flag subsets) out of the main document into referenced external documents.
- Cost: high. `$ref` to external URLs breaks generated clients that expect a single document; needs new routes and caching, and doc tests rewritten.
- Contract impact: public contract changes (document layout). Needs an owner "yes".
- Gain: frees most of the flag share of the 233 K, so OpenAPI headroom stops being consumed by flag fields.

### C. Raise the limits
`schemaToolChars` and `OPENAPI_MAX_CHARS` up by a fixed step (for example +2 K each).
- Cost: one line each, immediate.
- Contract impact: none structurally, but it means bigger AI tool replies (more tokens per `content_schema` call) and a larger public document (egress). It defeats the purpose of the ratchets and only postpones the same conflict; the next effect field hits the ceiling again.
- Needs the owner's explicit "yes"; ratchets only shrink by repository rule.

## Recommendation
A now (it removes the pressure on the AI tool and lets `schemaToolChars` shrink), B only if the OpenAPI ceiling blocks real work after p12 lands (see below: it already does), C only as a last resort and only with an explicit owner "yes".

## p12 trial merge (temp detached worktree from `feat/effect-registry-budgets` at 573e65fb8; nothing committed, worktree removed afterwards)

- `main` (fbe896c86) is the merge-base of the branch: merging it is a no-op ("already up to date"), no conflicts.
- `feat/ability-coverage-p12`: merges cleanly (no conflicts, 165 files). No changes to `lib/server/content/tool-schemas.ts`, the AI errors file, `lib/constants/ai.ts`, `openapi-limit.ts` or route-budgets, so no textual conflict anywhere in the limit constants.
- `pnpm cycles`: 0 SCC.
- Limits in the merged state:

| Artifact | Limit | Branch | Merged with p12 | Verdict |
|---|---|---|---|---|
| OpenAPI JSON | 233_700 | 233_142 | 235_768 | EXCEEDS by 2_068 (3 tests fail: `openapi.test.ts`, `openapi-4f2`, `openapi-4f4`) |
| largest kind schema (`flag`) | 18_600 | 18_089 | 18_188 | fits, headroom 412 |

- `tool-schemas.test.ts`, `openapi-4f3`, `openapi-module-kinds`: pass in the merged state.
- `tsc --noEmit` (8 GB heap): 18 errors, all semantic conflicts between p12 content/code and this branch's effect schema changes, none textual: 7 in `lib/utils/battle/spell/zone-upcast.ts`, 3 in `scripts/srd/overrides/monster-actions.ts`, 3 in `systems/wfrp/__tests__/rules/combat/weapon-refs.test.ts`, 2 in `data/library/__tests__/p12-homm-skills.test.ts`, 1 each in `systems/d20/rules/saves/save-ends.ts`, `scripts/srd/overrides/monster-actions-fear-charm.ts`, `lib/utils/abilities/__tests__/describe-fixtures.ts` (unknown properties such as `tick`, `linkedToCondition`, `ability`; `LogLine` vs `string`; readonly tuple vs mutable type). Merged p12 head: 565c8b1b8 (it advanced from 69134286f earlier in the session); recheck on the final p12 head before the real merge.

### Resolution rule
Textual conflicts in `tool-schemas.ts` or limit constants: take the lower limit of the two sides; a limit is never raised to absorb a merge. If p12 pushes a measurement over a limit, the fix is to shrink the artifact (options A/B), not to raise the constant. Consequence for p12: it cannot merge on top of this branch's `OPENAPI_MAX_CHARS` without either shrinking about 2.1 K of OpenAPI (option B or another dedupe of the new p12 schemas: `leave-map.ts`, `push.ts`, `effects-state.ts`) or an explicit owner "yes" to raise the limit (option C). That decision is the owner's.

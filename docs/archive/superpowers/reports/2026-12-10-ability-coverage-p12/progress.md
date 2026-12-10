# SDD ledger — plan: docs/superpowers/plans/2026-12-10-ability-coverage-p12-cheap-wins.md

Base: 33893f25a. Owner rules: no per-task reviews, implementers do not run tests; one final Opus review.

| Task | Status | Commit | Concerns |
|---|---|---|---|
| T1 | DONE | (see commit) | harpy markers; rows moved to new files for 500-line limit |
| T2 | DONE | 8433399d8 | spells.json regenerated once, committed in T3 |
| T3 | DONE | 1911912e3 | budgets: OpenAPI size likely up (charm.linkedToCondition, saveEnds.when enum, verbalOnly) |
| T4 | DONE | (see commit) | tests not run; damage-window interpretation, feet not enforced; see task-D3-report.md |

Ruling (D3): swallow damage window must be per single turn of ANY creature (RAW 'on a single turn'), not summed across a host cycle — clear the counter at every turn end; goes to final fix wave — cost if wrong: regurgitate triggers too easily.
Note (D3): regurgitate.feet not enforced (nearest free cell); releaseInvalidGrapples on swallow unchecked → final review.
| T5 | DONE | 314d68353 | breakable + sourceDown + breakFree action; tests not run |
| T6 | DONE | f1200f41e | stanch/endCheck, kraken fling (push.landNear), P4 actorIsGrantSource (harpy); tests not run |
| T7 | DONE | 07f63e14e | tests not run; budgets: OpenAPI up (upcastCount, speed); speeds from SRD 5.2 stat blocks from memory (not in repo text) |
| T8 | DONE | 0b6450bfd | tests not run; budgets: OpenAPI up (zone upcastDice, tally onFail union); success-half of celestial over-scales |

Note (D4): harpy repeat save now only for damage from other sources (P4) — final review checks vs 5.2 text; breakFree simplifications; endCheck.skill cast under tsc.
Note (D5): enthrall targets enemy side only + when not actorIsEnemy = no-op in battle → final review: retarget 'any' or regrade NARRATIVE (spec option c); conjure-celestial upcastDice overscales success half → fix wave; inline speeds from memory (verify vs 5.2).
| T9 | DONE | (see commit) | tests not run; sheet maxTargets no longer shows ranged bonus; budgets: OpenAPI/i18n maybe up; see task-D6-report.md |
| T10 | DONE | bea74c45e | tests not run; scout/prowler lose sheet cast |
| T11 | DONE | (see git log) | tests not run; hearth-cheer aura flag path unverified; diseases absent=0 |
| T12 | DONE | 69134286f | tests not run; budgets: OpenAPI up (teleportSelf.departCondition, QualityRef.minSl, castSl, wfrpBackfire); huntmaster key VS_MARK_BONUS |

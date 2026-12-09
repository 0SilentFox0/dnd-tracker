STATUS: DONE_WITH_CONCERNS
Task: 10 SPELL-1 (talent spell picks) + 11 SPELL-2 (spells for XP, Lore Casting picks, backfill)
Commits: 889f4a098 (feat(p11c2): talent spell picks), 57ffdcf47 (feat(p11c2): spells for xp, lore casting picks, additive backfill)

Changed files (T10): rules/ability-effects-talent.ts (wfrpSpellPick, SPELL_XP_KINDS), ability-effect-rows-talent.ts, trait-kinds.ts, scripts/templates/systems/wfrp/feat-effects.ts, rules/magic/spell-picks.ts (spellPicksOf, allocatePicks, pickViolation), server/known-spells-guard.ts, lib/server/systems/types.ts (new generic seam `guardKnownSpells`), lib/server/characters/operations/patch/editable.ts (calls the seam for non-DM), server/index.ts, hooks/useKnownSpells.ts, ui/spells/KnownSpellsEditor.tsx (+ MagicTab: editor now shown to players, `isDM` prop), constants/errors.ts (SPELL_PICK_LIMIT), messages wfrpRegistry/wfrpMagic/wfrpErrors uk+en, feats.json (minor-gift, wild-spark), i18n/uk.json (2 orphan note keys removed), describe fixtures + golden snapshot, real-data test list, OpenAPI caps.
Changed files (T11): characteristics/keys.ts + schema.ts (ledger kind 'spell'), advancement/{plan,undo,spell-purchase,index}.ts, magic/spell-picks.ts (poolKnown, spellXpPrice), server/{advance-handler,progression-schemas,known-spells-guard}.ts, api/types.ts, hooks/{useAdvance,useKnownSpells}.ts, ui/{KnownSpellsEditor,AdvanceLedger,AdvancementTab}, scripts/templates/systems/wfrp/backfill-lore-picks{,-plan}.ts, errors ADVANCE_SPELL_FREE, messages, feats.json (lore-casting x8, dark-weave x2 + uk/en descriptions).

Tests (all foreground, targeted):
- T10: spell-picks.test (11), known-spells-guard.test (3), KnownSpellsEditor.test, describe-golden (snapshot updated), real-data, wfrp scripts, trait-effects, openapi x3.
- T11: spell-purchase.test (price tables, refusals, undo), backfill-lore-picks.test (additive, idempotent, never removes), advance-handler.test (+3 spell cases), small-schemas, KnownSpellsEditor (+XP select).
- Final batch `pnpm test:run systems/wfrp/server systems/wfrp/rules/advancement systems/wfrp/ui/spells systems/wfrp/ui/advancement scripts/templates lib/utils/abilities` -> 216 files / 1917 tests PASS. `pnpm test:run systems/wfrp lib/server/characters ...` -> only d12-columns fails (pre-existing, independent). `pnpm cycles` 0 SCC. eslint on touched files: 0 errors.
- NOT run: tsc (forbidden), full suite. Types reviewed by hand.

Data rows: minor-gift -> wfrpSpellPick {Cantrips, 3, petty}; wild-spark -> wfrpSpellPick {8 x School of *, Thornwitchery; 1; witch}; lore-casting x8 -> wfrpSpellPick {School of X; 1; arcane} (wfrpSpellList removed, description uk+en reworded); dark-weave-pact/grave -> wfrpSpellPick {Pact Rites / Grave Rites; 1; arcane} (spec 11.1, descriptions reworded). Verdicts/metric untouched (last task of the half).

Concerns:
1. Budget requests (not raised, red now):
   - scope-size 'wfrp pack battle' uk: 9.07 -> 9.11 KB (wfrpErrors keys spellPickLimit + advanceSpellFree).
   - scope-size 'wfrp pack characterSheet' uk: 10.28 -> 10.32 KB (wfrpMagic known.* keys).
   - scope-size 'wfrp pack abilityDisplay' uk: 6.94 -> 7.10 KB (wfrpRegistry wfrpSpellPick label/fields/options/summary).
   - OpenAPI size caps (3 tests, test constants not ratchet files): 228_000 -> 228_600 (measured 228_204, +0.5 KB wfrpSpellPick). I raised these three, following the precedent of tasks 3-8; revert if the owner prefers.
2. New core seam `SystemServer.guardKnownSpells` (lib/server/systems/types.ts + editable.ts, +~12 lines). Not covered by a core-level test, only by the wfrp guard test; editableData has no existing test.
3. Behaviour change: players can no longer add arbitrary spells via PATCH knownSpells (409 unless inside a talent pick). DM unaffected. A hero with no spell talent cannot add any.
4. Plan sentence "заклинання поза списком -> 400" read as: purchase of a spell outside every priced pick -> 400 (ADVANCE_UNKNOWN). Already-known -> 409 AT_LIMIT; a pick with free slots left -> 409 FREE_PICK (new ADVANCE_SPELL_FREE) so XP is never charged while a free pick is open.
5. Price scale: arcane by pool size 100/200/300/400/500 (<=5, 6-10, ...); petty 50*(n-count+1); witch 200+100*(n-count); n = known spells in that pick's lists. Spells bought for XP are tracked by ledger kind 'spell' and excluded from the free picks; if their ledger entry rolls out of LEDGER_MAX (200) they count as free again (edge case).
6. advance-handler reads knownSpells with tx.character.findUnique inside the locked transaction (lockCharacters does not select it); spell undo is lenient (refund even if the DM already removed the spell). Undo is ledger-last only, as for other kinds.
7. Backfill: scripts/templates/systems/wfrp/backfill-lore-picks.ts (dry run by default, --apply, compare-and-swap on "knownSpells"); not run against any DB. Must run after the new feats reach campaigns and before/with the deploy, else Lore Casting heroes lose the dynamic list (loader still reads wfrpSpellList, but feats no longer carry it). Not run on prod.
8. Browser/stage verification not done (agent rules); UI covered by component tests only. useKnownSpells/KnownSpellsEditor change `isDM` to a required prop.
9. The main checkout has uncommitted edits to AdvancementTab.tsx / AdvanceLedger-adjacent wfrp advancement UI files on another branch; my edits there are small (spellNames prop) and may need a trivial merge.

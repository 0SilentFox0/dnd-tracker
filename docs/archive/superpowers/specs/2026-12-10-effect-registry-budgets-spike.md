# Effect registry budgets: i18n kind-shard measurements (Task 5)

Method: `gzipSync(JSON.stringify(trimWhatsNew(await loadMessages(locale, ns))), {level: 9})`, route namespaces built the same way as `scope-size.test.ts` (union of the layout chain). Sizes are bytes; subtree sizes are the standalone gzip of that subtree (marginal saving inside a route gzip is lower, see projection). Scratch scripts deleted.

## 1. Subtrees keyed by effect kind or flag (uk / en gzip bytes)

| Path | keys | uk | en | keyed by |
|---|---|---|---|---|
| abilityRegistry.effects.<kind> | 40 | 1825 | 1250 | kind |
| abilityRegistry.summary.effects.<key> | 62 | 2851 | 2163 | kind (key maps to a kind, e.g. summonUnit -> summon, pull/moveTo -> push) |
| abilityRegistry.summary.flags.<flag> | 64 | 2761 | 2012 | flag |
| abilityEditor.flags.<flag> | 63 | 2128 | 1472 | flag |
| editors.spellEffects.kinds.<kind> | 27 | 790 | 521 | kind |
| editors.spellEffects.fields.<kind> | 22 | 2442 | 1727 | kind |
| editors.spellEffects.hints.<kind> | 17 | 1341 | 951 | kind |
| **kind/flag-keyed total** | | **~14.1 KB** | | |

Not keyed by kind (stay in the scope, cannot be sharded by kind): abilityRegistry.triggers 1731, options 2620 (keyed by field), conditionTypes 799, stats 442, summary.conditions 1345, summary.triggers 294; abilityEditor.fields 2841 (keyed by field, shared across kinds), templates 1317 (recipes), optionGroups 95; editors.spellEffects.options 1063 (by field), zone 852, nested.
Namespace totals: abilityRegistry 13794 / 10890 (uk/en), abilityEditor 5696 / 4288, editors 5188 / 3854.

## 1b. Dependency map

Readers of the kind/flag subtrees:
- `abilityRegistry` via `useAbilityText` / `useTranslator('abilityRegistry')`: `components/abilities/{editor/AbilityPanel,flow/AbilityFlow,flow/EffectCard,recipes/RecipeGallery,recipes/RecipeForm,fields/*,sections/TriggerSection,editor/ConditionEditor}`, `components/spells/page/SpellFlowPanel`, `components/spells/form/{effects/*,forms/SpellFormEffects}`, `components/units/page/{UnitTraitsPanel,LegendaryPanel}`, `components/units/list/card/UnitTraitRows`.
- Outside the spells/units subtrees (these keep needing the full set or their own shard set): battle (`components/battle/{hud/EffectLine,participants/ParticipantDetails,wizards/*,dev/spells/SpellCard}`), character sheet/inventory (`character-profile/inventory/ItemDetails`), campaign info (`campaigns/info/detail/{Spell,Artifact,ArtifactSet}*`), `artifacts/ArtifactCard`, `skills/list/SkillCard`, systems `skilltrees`, `artifactsets`, `d20/ui/rules/CustomConditionsList`, `wfrp/ui/*`.
- Non-React readers of `abilityRegistry` keys (they only emit keys; translation happens in the consumer): `lib/utils/abilities/segments.ts`, `registry/effects/*`, `lib/utils/battle/log/codec.ts`, `lib/server/assistant/reads/reference.ts`, `lib/utils/duration/format.ts`, `lib/utils/campaigns/info-reference.ts`.
- `abilityEditor.flags` / `.fields` via `FlagEditor`, `FieldRenderer`, `registry-labels.ts` (owner key `flags.<flag>`), editor-only.
- `editors.spellEffects.*`: `components/spells/form/effects/**` (SpellEffectCard, ChooseOneOptionCard, ~20 per-kind editors, ZoneTriggerEditor), editor-only.

Routes: `abilityRegistry` is in the `abilityDisplay` pack, so it is loaded on spells list/detail/edit/new, units list/detail/edit/new, character sheet, battles, dm/maps, dm/rules, print, system, etc. `abilityEditor` + `editors` only on edit/new routes (EDITOR/CONTENT_EDIT packs).

Wrappability: every consumer under the spells subtree layouts (SpellFlowPanel, SpellEffectCard, per-kind editors, RecipeGallery/Form) is a React component below the route layout, so a provider component could cover them. Not verified at runtime. Things that would not fit a simple wrapper: (a) nested effects (`when`, `randomOf`, `chooseOne` options, zone triggers) render kinds absent from the page's top-level data, so "kinds present in page data" needs a recursive collector; (b) the "add effect" menu, `RecipeGallery` and `SpellOnlyField` list all kinds (lazy shard needed); (c) kinds in the shared `abilityRegistry` summary text are also read by units/battle/character routes, which keep the unsharded scope, so the shared source files must serve both modes. No component found that cannot be wrapped.

## 2. Kind usage over published content

Source: all `data/templates/**/*.json` (srd-5.2, heroes-homm, grim-d100; i18n/icons excluded). Effects are stored as `{kind, ...}` objects in arrays under `effects`, `spellEffects`, `then`, `else`, `onHit`, `onFail`, `onSuccessEffects`, `modifiers`, `options` of abilities/spells/units/feats/races/classes/artifacts. Counted occurrences of registry kinds with texts in these namespaces: **4198**. (About 600 more occurrences are WFRP system kinds, `wfrp*`, whose texts live in system packs, excluded.)

Top kinds: note 1416, flag 1037, dealDamage 396, modifyStat 286, applyCondition 231, grantAbility 113, heal 85, damageBonus 77, sheetEffect 54, askDm 48, chooseOne 38, mark 32, summonInline 31, dot 28, grantCast 25, summon 23, when 22, cleanse 19, leaveMap 18, forcedAction 17; then a long tail of 1-14 each (push 14, endEffect 12, grantAction 11 ... 31 kinds with < 10 occurrences).

**CORE_KINDS (20, covers 95.2%)**: note, flag, dealDamage, modifyStat, applyCondition, grantAbility, heal, damageBonus, sheetEffect, askDm, chooseOne, mark, summonInline, dot, grantCast, summon, when, cleanse, leaveMap, forcedAction.

Flags (1037 occurrences, 49 flags): **CORE_FLAGS (22, covers 95.2%)**: resistance 487, conditionImmunity 155, sense 59, saveAdvantage 55, ignoreMorale 34, multiTargetFalloff 28, checkAdvantage, ignoreDifficultTerrain, disadvantageForAttackers, noRetaliation, spellTargeting, creatureTypeAs, damageReduction, advantageForAttackers, minMorale, saveDisadvantage, spellImmunity, advantage, disadvantage, checkDisadvantage, counterAttack, unlimitedRetaliation.

Rare split (201 paths removable, 94 core): abilityRegistry.effects 26 rare / 14 core, summary.effects 40/22, summary.flags 42/22, abilityEditor.flags 41/22, spellEffects.kinds 21/6, fields 18/4, hints 13/4.

Rare vs core bytes (uk standalone gzip): effects 1410/658, summary.effects 1630/1535, summary.flags 1947/1138, abilityEditor.flags 1546/958, spellEffects.kinds 665/234, fields 1671/1191, hints 1078/428. Rare total about 9.96 KB standalone.

## 3. Projection (rare per-kind and per-flag subtrees deleted from the loaded route messages, regzipped)

| Route key | uk before | uk saved | en saved | upper bound (all kind/flag-keyed removed) uk / en |
|---|---|---|---|---|
| [id]/dm/spells | 61.8 KB | 2.79 KB | 2.31 KB | 4.74 / 4.00 |
| [id]/dm/spells/[spellId] | 74.2 KB | 2.83 KB | 2.30 KB | 4.73 / 4.00 |
| [id]/dm/spells/[spellId]/edit | 82.7 KB | **5.70 KB** | 4.52 KB | 8.96 / 7.37 |
| [id]/dm/spells/new | 82.3 KB | 5.71 KB | 4.55 KB | 8.99 / 7.29 |
| [id]/dm/units/[unitId]/edit | 89.5 KB | 5.76 KB | 4.54 KB | 9.15 / 7.39 |

Standalone subtree gzip overstates the saving because the route gzip already shares dictionary/repeated phrases across namespaces; the measured marginal saving is about 60 % of the standalone rare size.

## GATE 1 verdict: STOP

Projected saving on the pilot leaf `[id]/dm/spells/[spellId]/edit` is 5.7 KB uk (4.5 KB en) < 8 KB. Even the theoretical upper bound (removing every kind- and flag-keyed subtree, zero core) is 9.0 KB uk, i.e. about 11 % of the route, and needs the server-side shard computation, recursive kind collection, lazy menu shard and a provider on every consumer. The view routes (`spells`, `[spellId]`) would save under 3 KB. Tasks 6-8 are not started; the other 3 non-kind-keyed parts (fields, options, triggers, conditions, summary text, about 17 KB) cannot be reached by kind sharding.

Alternative worth a separate look (not measured here): route-level split of the edit-only namespaces, or trimming the `abilityRegistry.summary` text (8.8 KB), which is not kind-keyed.

## Round 2 measurements (edit-route i18n, Task 0)

Method as in section 3: each lever deletes subtrees from the loaded route messages and regzips the whole route (`gzipSync(JSON.stringify(trimWhatsNew(loadMessages)), {level: 9})`, namespaces = union of the layout chain). Baseline matches `route-budgets.ts` (spells edit 82.68 KB uk vs 82.7, spells new 82.32 vs 83.28, units edit 89.51 vs 89.6, units new 88.87 vs 88.9). Cells are `uk / en` KB saved. Each lever is alone; the COMBINED rows are one regzip of the union, not a sum. Scratch scripts deleted.

Reader audit: static, over the client-reachable import graph of each page (`routeGraph` of `lib/i18n/test/route-namespaces.ts`, same one the scope tests use). A namespace is "unread" when no reachable client file calls `useTranslations/useTranslator('ns...')` or contains a literal/template key `ns.…`; a key is "unread" when no reader file of its namespace mentions it as a quoted token (conservative mode additionally treats any non-literal `t(x)` call or a dynamic `parent.${…}` access in a reader file as reading every child). The table uses the conservative mode; the literal-only mode (optimistic, misses data-driven keys) is below it.

Table A, conservative audit:

| lever | spells/[spellId]/edit | spells/new | units/[unitId]/edit | units/new |
|---|---|---|---|---|
| baseline (uk / en KB) | 82.7 / 66.1 | 82.3 / 65.8 | 89.5 / 71.3 | 88.9 / 71.0 |
| a rare kinds/flags | 5.8 / 4.6 | 5.8 / 4.6 | 5.8 / 4.6 | 5.8 / 4.6 |
| b hyp abilityEditor.fields/flags+editors.spellEffects (brief wording) | 7.4 / 5.9 | 7.3 / 5.8 | 7.7 / 6.0 | 7.4 / 5.8 |
| b audit: unread abilityEditor/editors/spellEditor | 0.0 / 0.0 | 0.0 / 0.0 | 6.6 / 5.0 | 6.2 / 4.9 |
| c hyp abilityRegistry.summary.conditions/triggers + options/triggers (brief wording) | 3.7 / 2.9 | 3.7 / 3.0 | 3.7 / 2.9 | 3.7 / 3.0 |
| c audit: unread abilityRegistry (depth<=2) | 0.0 / 0.0 | 0.0 / 0.0 | 0.0 / 0.0 | 0.0 / 0.0 |
| d1 unread whole ns of characterSheet/abilityDisplay packs | 11.1 / 9.2 | 10.9 / 9.1 | 14.1 / 11.2 | 13.8 / 11.2 |
| d2 unread top-level keys in characterSheet/abilityDisplay ns | 8.3 / 6.8 | 8.3 / 6.8 | 10.7 / 8.2 | 10.4 / 8.4 |
| x unread whole contentLibrary-only ns (contentImport/contentCopy/compendium) | 3.4 / 2.8 | 3.4 / 2.8 | 3.4 / 2.8 | 3.4 / 2.8 |
| S1 scope-only: d1 + x (whole unread namespaces, no key splitting) | 14.5 / 11.9 | 14.3 / 11.8 | 21.4 / 17.1 | 21.0 / 17.0 |
| COMBINED audit-safe b+c+d (no kind sharding) | 20.1 / 16.4 | 19.8 / 16.3 | 28.8 / 23.1 | 28.4 / 23.1 |
| COMBINED audit-safe a+b+c+d | 25.8 / 21.0 | 25.5 / 20.8 | 32.7 / 26.1 | 32.2 / 26.0 |
| COMBINED upper bound (a + hyp b,c + all unread) | 37.5 / 30.5 | 37.1 / 30.2 | 42.6 / 34.1 | 42.1 / 33.8 |

Table B, same rows with the literal-only audit (upper bound, dynamic keys not protected); only rows that differ:

| lever | spells/[spellId]/edit | spells/new | units/[unitId]/edit | units/new |
|---|---|---|---|---|
| b audit: unread abilityEditor/editors/spellEditor | 1.6 / 1.3 | 1.6 / 1.4 | 8.2 / 6.4 | 7.9 / 6.4 |
| c audit: unread abilityRegistry (depth<=2) | 2.4 / 2.0 | 2.4 / 2.2 | 2.4 / 2.0 | 2.5 / 2.3 |
| d2 unread top-level keys in characterSheet/abilityDisplay ns | 8.4 / 6.9 | 8.4 / 7.0 | 10.8 / 8.4 | 10.6 / 8.5 |
| COMBINED audit-safe b+c+d (no kind sharding) | 24.2 / 19.9 | 24.2 / 19.7 | 33.1 / 26.5 | 32.9 / 26.4 |
| COMBINED audit-safe a+b+c+d | 30.0 / 24.4 | 29.7 / 24.1 | 37.0 / 29.6 | 36.5 / 29.3 |

### What the levers turned out to be

- (a) rare kinds/flags: 5.8 / 4.6 KB on every edit route (same as Gate 1), and it still needs the rejected server-side kind sharding. Not where the money is.
- (b) brief wording (`abilityEditor.fields/flags`, `editors.spellEffects`) is 7.4 KB on the spell routes but is read there (`FieldRenderer`, `EffectCard`, every `components/spells/form/effects/**` editor), so it is not removable. The real (b) win is on the unit routes: the `editors` namespace (5.2 KB uk) has zero readers on `units/[unitId]/edit` (loaded there through the `abilityEditor` pack; the `units/new` namespace list does not include it) plus `spellEditor` partly: 6.6 / 5.0 KB conservative. Spell routes: about 0.
- (c) brief wording (`summary.conditions/triggers`, `options`, `triggers`) is 3.7 KB, but conservative audit finds readers on all four routes (UnitTraits/Legendary/SpellFlowPanel via the shared summary text and the trigger/option pickers); literal-only audit finds just 2.4 KB of other unread `abilityRegistry` leaves (effects/triggers/options/targets/damageTypes entries). Treat (c) as 0 to 2.4 KB.
- (d) is the real lever. The spell edit/new chain inherits `contentLibrary` (from `[id]/dm/spells`) and `characterSheet` (from `[spellId]`), and the unit chain `characterSheet` via EDITOR. In the reachable client graph these namespaces have no reader on the four routes: `characterProfile`, `rest`, `races`, `feats`, `backgrounds`, `skills`, `artifacts` (units routes also `editors`), plus `contentImport`, `contentCopy`. A grep of the quoted name finds only `route-scopes.ts`, `core-namespaces.ts` and `lib/constants/content-kinds.ts` (kind ids, not translator namespaces), and `dynamic` translator calls in the reachable files are only the two wrappers. Whole-namespace removal (S1, no key splitting, only a scope/layout-chain change): 14.5 / 11.9 KB on the spell edit pilot, 21.4 / 17.1 on unit edit. d2 (top-level keys unread in namespaces that are read only partly, e.g. `characters` read by `SpellMultiSelect` alone, `classes` by `columns.ts`, `choices` by schemas, most of `spells`, `battleCommon`) adds up to 8.3 KB uk on the pilot but needs those namespaces split.

Caveats: the audit is static. Texts reached by keys that come from data or non-literal construction outside the reachable graph, and validation/issue keys the code only emits, can still be read at runtime (the scope tests exempt several such files). Before any removal each dropped namespace needs a route smoke (open edit/new for spells and units in uk and en, no raw keys) and the `route-scopes` "no unused namespaces" test is the natural guard. A d1 removal is a layout-chain/scope change (edit routes must stop inheriting `contentLibrary`/`characterSheet` packs), not a key-level change; it also touches the view route `[spellId]` only if its own scope is trimmed.

### Verdict

combined = 20.1 KB uk on the pilot route, gate 12 KB: PASS

(Pilot `[id]/dm/spells/[spellId]/edit`, audit-safe b+c+d without kind sharding, conservative audit; 25.8 KB with lever a added; scope-only S1 without key splitting = 14.5 KB, also above 12. The pass comes from unread namespaces/keys (d), not from the kind/flag levers (a-c), which together with sharding are worth about 5.8 KB on the spell routes.)

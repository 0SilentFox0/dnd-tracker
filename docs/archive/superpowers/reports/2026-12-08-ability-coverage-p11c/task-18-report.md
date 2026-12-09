STATUS: DONE_WITH_CONCERNS
Task: 18 verdicts, metric, docs 11c-2
Commit: fe2ee7a28 (chore(p11c2): grim talent verdicts, coverage and docs for 11c-2)
Metric (pnpm content:coverage --template grim-d100): talents 210/4/3/28 (plan 214/2/1/28, controller expected 212/2/3/28); spells 180/30/8/34 (plan 180/29/9/34).
Verdicts: FULL for blade-bind, weapon-wrest, diversion, counterstrike, formation-drill, terrain-strider x6, minor-gift, wild-spark, focused-mind, battle-weaver, fortune-s-favour, short-blade-trick, hardened poison/cold, deep-sight, twilight-eyes; spells steadfast-ranks FULL.
Honest deviations: charge-stopper PARTIAL (ORDER: free blow after the charger attack, canon before); hardened-against-plague PARTIAL (DISEASE_TEST: no disease test in app). quick-draw, dogged-pursuit stay NONE (OPT).
whats-new: 2026-12-09-wfrp-spell-picks (systems/wfrp/meta.ts + uk/en); root scope green.
Docs: abilities, rule-systems, battle, map-modes, STATUS (merge checklist with backfills).
Tests: wfrp scripts + onboarding + i18n -> only scope-size wfrp pack battle/characterSheet/abilityDisplay uk red (pre-existing, not raised).

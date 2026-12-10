# D5 (T7 + T8) report

Commits: 07f63e14e (T7), 0b6450bfd (T8). Tests written, not run.

## T7
- SummonInlineSchema: upcastCount (1..4), speed (0..120, multipleOf 5). Engine: extra = floor(steps/upcastEvery)*upcastCount; speed -> InlineSummon -> inlineUnitRow (row speed + statblock.movement.walk). Describe string (+{upcastCount} per N), editor fields, i18n uk/en, label-keys test.
- animate-dead: upcastEvery 1, upcastCount 2, Skeleton 30 / Zombie 20, no cap (13 at slot 9). FULL.
- dream: moved to utility (sheet(1,'day',flag noRestBenefit) + askDm + note), removed from the battle override; uk/en note text updated (same key index 2); tests updated. FULL.
- enthrall: modifyStat wrapped in when(not actorIsEnemy). FULL.
- Speeds (SRD 5.2 stat blocks are not in repo text; from memory, walk speed or fly if only fly): Skeleton 30, Zombie 20, Animated Object 30, Arcane Hand 60 (both overrides), Ghoul 30, Familiar 30 (assumed), Otherworldly Steed 60, Flaming Sphere 30, Faithful Hound 30, Floating Disk 30 (assumed), Spectral Hand 30, Simulacrum 30 (assumed), Draconic Spirit 30 (fly 60 not modeled), Giant Insect 40, Unseen Servant 15. Left at 0: Guardian of Faith, Elemental Spirit (intangible aura), Projected Image / Illusory Double (moved by their own move action).
## T8
- ZoneTrigger.upcastDice (1..4): registerZone scales dice-string dealDamage/heal (incl. inside when) by upcastDice*(castLevel - spell.level) for onEnter/onTurnStart/onExit/onTurnEnd/onMove/onRound (helper lib/utils/battle/spell/zone-upcast.ts; castLevel passed from spellZoneHazard). conjure-celestial celestialZone upcastDice 1. FULL.
- tally.onFail item union += {leaveMap:'banish', rounds?}; save-ends.ts applies a permanent (or timed) offMap banish via upsertTimedEffect, log battleLog.saves.tallyBanished; describe key summary.effects.tallyBanish; SaveEndsField shows banish rows read-only. prismatic-spray violet = blinded + saveEnds wis tally 1/1 onFail banish. FULL.
- verdicts.json: animate-dead, dream, enthrall, conjure-celestial, prismatic-spray -> FULL. spells.json regenerated.

## Concerns / budget requests
- budget request: OpenAPI size (openapi.test.ts, openapi-4f2, 4f4; limit 238_400) will grow by a few hundred bytes (upcastCount, speed, ZoneTrigger.upcastDice, onFail union); controller to measure.
- conjure-celestial: upcastDice scales the success half (3d12) by the same +1d12/level (should be +0.5); heal lacks the spell modifier (not modeled).
- enthrall now does nothing to enemies (canon in battle); area targets enemy side only.
- dream disappears from the battle spell list (utility only).
- Violet banish is permanent until the DM returns the token; timing is the target's save-ends timing, not the caster's next turn.

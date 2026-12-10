import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/api/actor', () => ({ resolveActor: vi.fn() }));

import { buildOpenApi } from '@/lib/server/content/openapi';

const doc = buildOpenApi();

describe('OpenAPI 4f-4', () => {
    it('feats collection and item paths; Choice is a shared component', () => {
        expect(Object.keys(doc.paths)).toEqual(
            expect.arrayContaining([
                '/api/campaigns/{id}/feats',
                '/api/campaigns/{id}/feats/{featId}',
            ])
        );
        expect(doc.components.schemas).toHaveProperty('Choice');
        expect(JSON.stringify(doc.components.schemas.FeatsCreate)).toContain(
            '#/components/schemas/Choice'
        );
    });

    it('races and classes reference the shared Choice', () => {
        expect(JSON.stringify(doc.components.schemas.RacesCreate)).toContain(
            '#/components/schemas/Choice'
        );
        expect(JSON.stringify(doc.components.schemas.ClassesCreate)).toContain(
            '#/components/schemas/Choice'
        );
        expect(JSON.stringify(doc.components.schemas.SpellsCreate)).toContain(
            'lists'
        );
    });

    it('stays under the size budget', () => {
        expect(JSON.stringify(doc).length).toBeLessThan(242_100); // P13 ability/spell effect fields; P12 ability/spell effect fields measured 241.06 KB; 11d T21 zone illusion/seenThroughBy/revealOnTrigger + study action ~0.27 KB, measured 238.34 KB; 11d T20 zone gas/burnsOn/steer + disperseZones map effect ~0.86 KB, measured 238.08 KB; 11d T19 zone blocksTeleport(dir/save/who) + blocksSpells(maxLevel) ~0.49 KB, measured 237.22 KB; 11d T18 indifferent marker + suppressConditions in chooseOne (+immune) + dealDamage.fall + noFallDamage flag + grantCast movement/moveFeet + inline teleportSelf + summonInline count ability ~0.87 KB, measured 236.73 KB; 11d T16+T17 saveEnds when/by + endsOn outOfSight/endsMinFeet + onSuccessEffects + revealed.to/creatureTypeAs/noRestBenefit flags + rollModifier.checkAbility ~1.15 KB, measured 235.86 KB; merge main: class proficiencies.half ~0.05 KB; 11d T14 spellImmunity maxLevel/upcastLevel + randomOf.perTarget + sheetEffect restBenefit/heal/upcastHeal ~0.36 KB, measured 234.71 KB; 11d T13 no_free_attacks marker + spellFailure flag + weaponOverride.extraDamageType ~0.45 KB, measured 234.35 KB; 11d T11+T12 free zone move + targetCreatureType.who + targetHasCondition.bySelf + endsOn ownAction + d20Grapple ~0.63 KB, measured 233.89 KB; 11d T10 linkedToCondition on flag subset/modifyStat/grantAbility/dot + dot.tick ~1.28 KB, measured 233.26 KB; 11d T9 save dc/autoFail + vsConditions + cureSave ~0.3 KB, measured 231.98 KB; 11d T8 chooseOne grantCast option + inline upcastDice/cantripScaling ~1.62 KB, measured 231.68 KB; 11d T7 hitRider onHit/extraVs/saveModeIf ~0.59 KB, measured 230.06 KB; 11d T6 cleanse filter + heal upcast/pool ~0.27 KB, measured 229.47 KB; 11c2 TER-1 biome (map biome + flag terrain) + riposte/reactionStrike kinds ~0.15 KB, measured 229.14 KB; 11c2 talent kinds (drilled, warWizard, beatBlade, disarm, distract) + beaten/distracted markers ~0.1 KB, measured 229.02 KB; 11c2 wfrpFortuneMax ~0.3 KB, measured 228.95 KB; 11c2 wfrpSessionPower ~0.03 KB, measured 228.63 KB; 11c2 wfrpSpellPick ~0.5 KB, measured 228.2 KB; 11c system effect kinds shared via $ref in Effect/SpellEffect (-4.3 KB), measured 227.7 KB; 11c wfrpAdvanceMod + magicResistance + testMod exceptSpec ~0.75 KB; 11c talent kinds + coinsMult ~0.2 KB; 11c wfrpFearless + downtime healWounds ~0.4 KB; 11c TAL-1 talent kinds ~0.2 KB; 11c wfrpAttackModFloor + wfrpWeaponFlaw + wfrpDamageBonus ~2.55 KB; 11c wfrpConditionGuard ~0.95 KB; 11c wfrpTestMod when + unitsSl ~0.08 KB; 11b2 targeting filter downed ~0.04 KB; 11b2 blocksMissiles ~0.15 KB; 11b2 wfrpInvisible + wfrpAttackGate ~0.6 KB; 11b2 wfrpMartyr + corrosiveBlood ~0.3 KB; 11b2 summon at ~0.04 KB; 11b2 cast-time SL fields (teleport feet, summon count, maxTargets) ~0.13 KB; 11b2 wfrpSlay + grant onSuccess + slPenaltyPer ~0.45 KB; 11b wfrpDenyAdvantage + wfrpPassion slAfterKill + weapon onHit ~0.6 KB; 11b wfrpSuffocate + wfrpChannelGain + castMod rangeFt + ward fire ~0.8 KB; 11b anchoredZone radius cast + applyCondition strength ~0.15 KB; 11b wfrpArmourWear + onlyAtZero + ifClean ~0.2 KB; 11a wfrpCleanse ~0.95 KB; 10d wfrpSpellList + wfrpDowntimeMod ~2 KB; 10c map effects ~2 KB; 10a utility mode enum ~0.5 KB; 5h-1 trait effects ~1.4 KB, 5h-2 rules.tables ~7.2 KB, 5h-4 downtime actions, 5h-3 mutation slots ~2 KB, 5h-3 corruption actions ~0 KB (total ~193.7 KB), 9b weaponOverride ~1.2 KB, 9b wfrpWeaponQuality ~1.4 KB, 8a zone/terrain fields + suppressConditions ~7 KB
    });
});

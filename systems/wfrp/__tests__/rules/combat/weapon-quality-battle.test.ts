import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { withStats } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { mitigateWfrpDamage } from '@/systems/wfrp/rules/combat/damage/mitigate';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const attack = {
    id: 'sword',
    name: 'sword',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '',
    damageBonus: 6,
    damageType: 'physical',
    system: ATTACK_SLOT.write({ qualities: [], flaws: [] }),
} as unknown as BattleAttack;

const attacker = (...effects: object[]): BattleParticipant =>
    attackerWithSb(0, ...effects);

const attackerWithSb = (sb: number, ...effects: object[]): BattleParticipant =>
    withStats(
        makeParticipant({
            id: 'a',
            side: ParticipantSide.ENEMY,
            abilities: effects.map((e, i) =>
                resolved({
                    id: `a${i}`,
                    trigger: { event: 'passive' },
                    effects: [
                        { kind: 'wfrpWeaponQuality', appliesTo: 'all', ...e },
                    ],
                } as never)
            ),
        }),
        { sb }
    );

const target = () =>
    withStats(makeParticipant({ id: 't' }), {
        tb: 0,
        ap: { head: 3, arm: 3, body: 3, leg: 3 },
    });

const hit = (a: BattleParticipant) =>
    mitigateWfrpDamage({
        attacker: a,
        target: target(),
        weapon: 6,
        amount: 6,
        margin: 0,
        location: 'body',
        crit: false,
        attackRoll: 24,
        rng: () => 0.5,
        rules: canon,
        attack,
    });

describe('WFRP weapon quality effects in a hit', () => {
    it('baseline without effects', () => {
        expect(hit(attacker()).amount).toBe(3);
    });

    it('damage formula adds WPB', () => {
        expect(hit(attacker({ damage: 'wpb' })).amount).toBe(6);
    });

    it('set replaces the weapon damage', () => {
        expect(hit(attacker({ damage: '10', damageMode: 'set' })).amount).toBe(
            7
        );
    });

    it('set with a Strength bonus adds the bonus once', () => {
        const withSb = (sb: number) =>
            hit(attackerWithSb(sb, { damage: '10', damageMode: 'set' })).amount;

        expect(withSb(2) - withSb(0)).toBe(2);
    });

    it('ignoreAp drops the armour', () => {
        expect(hit(attacker({ ignoreAp: true })).amount).toBe(6);
    });

    it('inflict ablaze lands on a hit', () => {
        const result = hit(
            attacker({
                qualities: [{ key: 'inflict', value: 1, condition: 'ablaze' }],
            })
        );

        expect(
            conditionLevel(result.afterHit!(target(), 1).participant, 'ablaze')
        ).toBeGreaterThan(0);
        expect(hit(attacker()).afterHit).toBeUndefined();
    });
});

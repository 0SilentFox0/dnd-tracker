import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { withStats } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { mitigateWfrpDamage } from '@/systems/wfrp/rules/combat/damage/mitigate';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const axe = (qualities: object[] = []) =>
    ({
        id: 'axe',
        name: 'axe',
        type: AttackType.MELEE,
        attackBonus: 0,
        damageDice: '',
        damageBonus: 6,
        damageType: 'physical',
        system: ATTACK_SLOT.write({ qualities: qualities as never, flaws: [] }),
    }) as unknown as BattleAttack;

const wielder = (...effects: object[]): BattleParticipant =>
    withStats(
        makeParticipant({
            id: 'a',
            side: ParticipantSide.ENEMY,
            abilities: effects.map((e, i) =>
                resolved({
                    id: `a${i}`,
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'wfrpWeaponQuality', appliesTo: 'melee', ...e }],
                } as never)
            ),
        }),
        { sb: 0 }
    );

const bleeding = (): BattleParticipant =>
    applyWfrpConditionTo(
        withStats(makeParticipant({ id: 't' }), {
            tb: 0,
            ap: { head: 0, arm: 0, body: 0, leg: 0 },
        }),
        { key: 'bleeding', round: 1, sourceName: 'x' }
    ).participant;

const strike = (a: BattleParticipant, attack: BattleAttack) =>
    mitigateWfrpDamage({
        attacker: a,
        target: bleeding(),
        weapon: 6,
        amount: 6,
        margin: 0,
        location: 'body',
        crit: false,
        attackRoll: 24,
        rng: () => 0.5,
        rules: canon,
        attack,
    }).afterHit?.(bleeding(), 1).participant;

const frost = { onHit: { remove: ['bleeding'], block: ['bleeding'] } };

describe('E-ONHIT: on-hit weapon quality', () => {
    it('a hit strips Bleeding from the target', () => {
        expect(conditionLevel(bleeding(), 'bleeding')).toBeGreaterThan(0);
        expect(conditionLevel(strike(wielder(frost), axe())!, 'bleeding')).toBe(0);
    });

    it('the weapon no longer inflicts the blocked condition', () => {
        const bleeder = [{ key: 'inflict', value: 1, condition: 'bleeding' }];

        const stripped = strike(wielder(frost), axe(bleeder))!;

        expect(conditionLevel(stripped, 'bleeding')).toBe(0);

        const plain = strike(wielder({ qualities: bleeder }), axe());

        expect(conditionLevel(plain!, 'bleeding')).toBeGreaterThan(1);
    });

    it('other inflicted conditions still land', () => {
        const hit = strike(
            wielder({
                ...frost,
                qualities: [{ key: 'inflict', value: 1, condition: 'fatigued' }],
            }),
            axe()
        )!;

        expect(conditionLevel(hit, 'fatigued')).toBeGreaterThan(0);
        expect(conditionLevel(hit, 'bleeding')).toBe(0);
    });
});

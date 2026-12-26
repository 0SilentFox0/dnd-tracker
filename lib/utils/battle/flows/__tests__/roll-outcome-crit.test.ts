import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { rollOutcomeOf } from '@/lib/utils/battle/flows/attack/roll-outcome';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const SWORD = {
    id: 's',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const flag = (name: string) => ({ kind: 'flag', flag: name }) as StaticEffect;

const hero = placed('a', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } });

const outcome = (x: number, flags: string[], d20 = 15) => {
    const target = grantPassive(
        placed('t', { at: { x, y: 0 } }),
        flags.map(flag)
    );

    return rollOutcomeOf(
        hero,
        target,
        SWORD,
        {
            order: [hero, target],
            round: 1,
            map: testMap(),
            rules: DEFAULT_RULES,
        },
        { d20, mode: 'normal' }
    );
};

describe('rollOutcomeOf: an automatic critical', () => {
    it('a hit on an unconscious target next to the attacker is a critical', () => {
        expect(outcome(1, ['autoCritAdjacent'])).toBe('crit');
    });

    it('not from afar, and not against crit immunity', () => {
        expect(outcome(4, ['autoCritAdjacent'])).toBe('hit');
        expect(outcome(1, ['autoCritAdjacent', 'critImmunity'])).toBe('hit');
        expect(outcome(1, ['critImmunity'], 20)).toBe('hit');
    });
});

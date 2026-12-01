import { describe, expect, it } from 'vitest';

import { d20RejudgeHit } from '../rejudge';

import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';

describe('d20RejudgeHit', () => {
    const target = createMockParticipant({
        basicInfo: { ...createMockParticipant().basicInfo, id: 't' },
        combatStats: { ...createMockParticipant().combatStats, armorClass: 15 },
    });

    const attacker = createMockParticipant({
        basicInfo: { ...createMockParticipant().basicInfo, id: 'a' },
    });

    const base = {
        total: 17,
        critical: false,
        fumble: false,
        attackerId: 'a',
        target,
        participants: [attacker, target],
    };

    const shield: StaticEffect[] = [
        { kind: 'modifyStat', stat: 'armor', flat: 5 },
    ];

    it('hits against the plain AC', () => {
        expect(d20RejudgeHit(base)).toEqual({ isHit: true, defenseValue: 15 });
    });

    it('misses once a reaction raised the AC', () => {
        expect(d20RejudgeHit({ ...base, targetExtra: shield })).toEqual({
            isHit: false,
            defenseValue: 20,
        });
    });

    it('a critical still hits', () => {
        expect(
            d20RejudgeHit({ ...base, critical: true, targetExtra: shield })
                .isHit
        ).toBe(true);
    });

    it('a fumble misses', () => {
        expect(d20RejudgeHit({ ...base, fumble: true }).isHit).toBe(false);
    });

    it('guaranteedHit of the attacker hits', () => {
        expect(
            d20RejudgeHit({
                ...base,
                targetExtra: shield,
                attackerExtra: [{ kind: 'flag', flag: 'guaranteedHit' }],
            }).isHit
        ).toBe(true);
    });
});

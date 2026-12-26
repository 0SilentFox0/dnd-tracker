import { describe, expect, it } from 'vitest';

import { wfrpOnZeroHp } from '../on-zero-hp';

import { CombatStatus } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';

const CANON_RULES = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const run = (
    beforeStatus: (typeof CombatStatus)[keyof typeof CombatStatus]
) => {
    const before = makeParticipant({ id: 'a', hp: 5, maxHp: 20 });

    const down = {
        ...before,
        combatStats: { ...before.combatStats, status: beforeStatus },
    };

    const after = {
        ...down,
        combatStats: { ...down.combatStats, currentHp: 0 },
    };

    return wfrpOnZeroHp({
        before: down,
        after,
        amount: 5,
        rng: mulberry32(1),
        participants: [after],
        rules: WFRP_RULES,
        round: 1,
        crit: undefined,
        map: null,
    });
};

describe('wfrpOnZeroHp', () => {
    it('active target going to 0 falls unconscious with a log line and a crit', () => {
        const r = run(CombatStatus.ACTIVE);

        expect(r.participant.combatStats.status).toBe(CombatStatus.UNCONSCIOUS);
        expect(r.messages).toHaveLength(2);
    });

    it('already unconscious target gets no second line and no crit', () => {
        const r = run(CombatStatus.UNCONSCIOUS);

        expect(r.participant.combatStats.status).toBe(CombatStatus.UNCONSCIOUS);
        expect(r.messages).toEqual([]);
    });

    it('canon: an out-of-fight fighter restored to ACTIVE can fall again', () => {
        const before = withWfrpState(
            makeParticipant({ id: 'a', hp: 5, maxHp: 20 }),
            { outOfFight: true }
        );

        const after = {
            ...before,
            combatStats: { ...before.combatStats, currentHp: 0 },
        };

        const r = wfrpOnZeroHp({
            before,
            after,
            amount: 8,
            rng: mulberry32(1),
            participants: [after],
            rules: CANON_RULES,
            round: 1,
            crit: undefined,
            map: null,
        });

        expect(r.messages.length).toBeGreaterThan(0);
    });
});

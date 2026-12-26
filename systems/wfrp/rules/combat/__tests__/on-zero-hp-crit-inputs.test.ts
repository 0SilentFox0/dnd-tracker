import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const seen = vi.hoisted(() => ({ calls: [] as unknown[][] }));

vi.mock('@/systems/wfrp/rules/combat/crit/effect', async (importOriginal) => {
    const actual =
        await importOriginal<
            typeof import('@/systems/wfrp/rules/combat/crit/effect')
        >();

    return {
        ...actual,
        applyWfrpCrit: (...args: Parameters<typeof actual.applyWfrpCrit>) => {
            seen.calls.push(args);

            return actual.applyWfrpCrit(...args);
        },
    };
});

import { CombatStatus } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { wfrpOnZeroHp } from '@/systems/wfrp/rules/combat/crit/on-zero-hp';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

describe('the crit of a blow that downs', () => {
    it('knows its round, the edition and may be answered', () => {
        const before = makeParticipant({ id: 'a', hp: 5, maxHp: 20 });

        const after = {
            ...before,
            combatStats: {
                ...before.combatStats,
                currentHp: 0,
                status: CombatStatus.ACTIVE,
            },
        };

        wfrpOnZeroHp({
            before,
            after,
            amount: 5,
            crit: undefined,
            map: null,
            rng: mulberry32(1),
            participants: [after],
            rules: WFRP_RULES,
            round: 4,
        });

        const [, , round, edition, react] = seen.calls[0];

        expect(round).toBe(4);
        expect(edition).toBeDefined();
        expect(react).toBeDefined();
    });
});

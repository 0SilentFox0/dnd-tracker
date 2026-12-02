import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { lairStateOf, resistSpentOf } from '@/systems/lair/rules/state';
import type { BattleParticipant } from '@/types/battle';

const LAIR = { active: true, usedRound: 2, lastKey: 'k', baseResistances: 2 };

const withData = (
    extra: Record<string, unknown>,
    system?: unknown
): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        battleData: {
            ...p.battleData,
            ...extra,
            ...(system !== undefined && { system }),
        } as BattleParticipant['battleData'],
    };
};

const EXT = { key: 'd20', data: { ext: { lair: LAIR } } };

describe('legacy battleData.lair (active battle started before the deploy)', () => {
    it('reads the same lair state from the pre-ext form and from ext.lair', () => {
        const legacy = withData({ lair: { ...LAIR, resistSpent: 1 } });

        const upgraded = withData({}, EXT);

        expect(lairStateOf(legacy)).toEqual(LAIR);
        expect(lairStateOf(upgraded)).toEqual(LAIR);
    });

    it('ext.lair wins over a stale legacy battleData.lair', () => {
        const both = withData({ lair: { ...LAIR, active: false } }, EXT);

        expect(lairStateOf(both)?.active).toBe(true);
    });

    it.each([
        ['legendary only', { legendary: { resistSpent: 2 } }, 2],
        ['legacy lair only', { lair: { ...LAIR, resistSpent: 1 } }, 1],
        [
            'both: legendary wins',
            {
                legendary: { resistSpent: 2 },
                lair: { ...LAIR, resistSpent: 1 },
            },
            2,
        ],
        ['neither', {}, 0],
    ])('resistSpentOf: %s', (_name, extra, expected) => {
        expect(resistSpentOf(withData(extra))).toBe(expected);
    });
});

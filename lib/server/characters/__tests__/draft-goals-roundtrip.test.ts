import { describe, expect, it } from 'vitest';

import { mergeDraftGoals } from '@/lib/server/characters/draft-goals';
import { draftIdentity } from '@/lib/utils/characters/draft-identity';

const stored = [
    { id: 'd1', text: 'Find the heir', status: 'active', author: 'dm' },
    {
        id: 'p1',
        text: 'Pay the debt',
        title: 'Debt',
        status: 'done',
        author: 'player',
    },
];

describe('draft goals: open and save without a change', () => {
    it('neither copies a DM goal nor replaces a goal without a kind', () => {
        const { goals } = draftIdentity({ name: 'A', goals: stored });

        expect(goals).toEqual([{ text: 'Pay the debt', kind: 'personal' }]);
        expect(mergeDraftGoals(stored, goals)).toEqual([stored[1], stored[0]]);
    });
});

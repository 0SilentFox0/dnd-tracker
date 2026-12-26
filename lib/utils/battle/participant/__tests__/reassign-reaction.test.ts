import { describe, expect, it } from 'vitest';

import { retargetPendingChoice } from '@/lib/utils/battle/participant/control/reassign-controller';
import type { ShownReaction } from '@/lib/utils/battle/reaction/types';

describe('retargetPendingChoice for a reaction window', () => {
    it('turns the offer of a handed-over reactor into a DM offer', () => {
        const shown: ShownReaction = {
            kind: 'reaction',
            windowId: 'w',
            actorId: 'foe',
            deadline: '2026-01-01T00:00:00.000Z',
            trigger: { on: 'hitAgainst', attackerId: 'foe', targetId: 'wiz' },
            offers: [
                { reactorId: 'wiz', dm: false, options: [] },
                { reactorId: 'other', dm: false, options: [] },
            ],
        };

        const next = retargetPendingChoice(
            { shown, hidden: { userId: 'u1', isDM: false } },
            'u1',
            'dm',
            new Set(['wiz'])
        );

        const offers = (next?.shown as ShownReaction).offers;

        expect(offers.map((o) => o.dm)).toEqual([true, false]);
        expect(next?.hidden).toMatchObject({ userId: 'dm', isDM: true });
    });
});

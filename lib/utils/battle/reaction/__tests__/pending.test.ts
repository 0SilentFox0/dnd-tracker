import { describe, expect, it } from 'vitest';

import {
    asShownReaction,
    asTimedWindow,
    redactReactionForPlayers,
} from '../pending';
import type { ShownReaction } from '../types';

const shown: ShownReaction = {
    kind: 'reaction',
    windowId: 'w1',
    actorId: 'foe',
    deadline: '2026-01-01T00:00:10.000Z',
    trigger: {
        on: 'hitAgainst',
        attackerId: 'foe',
        targetId: 'p',
        total: 17,
        defense: 15,
    },
    offers: [
        {
            reactorId: 'p',
            dm: false,
            options: [
                {
                    id: 'spell:shield',
                    kind: 'spell',
                    spellId: 'shield',
                    slotLevels: [1],
                    label: 'Shield',
                },
            ],
        },
        { reactorId: 'm', dm: true, options: [] },
    ],
};

describe('reaction pending', () => {
    it('asShownReaction tells reaction from counter and crit', () => {
        expect(asShownReaction(shown)).toBe(shown);
        expect(asShownReaction({ kind: 'counter' })).toBeNull();
        expect(asShownReaction({ kind: 'crit' })).toBeNull();
        expect(asShownReaction(null)).toBeNull();
    });

    it('drops DM offers but keeps numbers while a player can still answer', () => {
        const out = redactReactionForPlayers(shown);

        expect(out.offers.map((o) => o.reactorId)).toEqual(['p']);
        expect(out.dmDeciding).toBe(true);
        expect(out.trigger.total).toBe(17);
    });

    it('hides the numbers when only DM offers remain', () => {
        const out = redactReactionForPlayers({
            ...shown,
            offers: [shown.offers[1]],
        });

        expect(out.offers).toEqual([]);
        expect(out.dmDeciding).toBe(true);
        expect(out.trigger).toEqual({
            on: 'hitAgainst',
            attackerId: 'foe',
            targetId: 'p',
        });
    });

    it('asTimedWindow serves counter and reaction, not crit', () => {
        const want = {
            windowId: 'w1',
            deadline: shown.deadline,
            actorId: 'foe',
        };

        expect(asTimedWindow(shown)).toEqual(want);
        expect(
            asTimedWindow({ kind: 'counter', offers: [], ...want })
        ).toEqual(want);
        expect(asTimedWindow({ kind: 'crit', windowId: 'x' })).toBeNull();
    });
});

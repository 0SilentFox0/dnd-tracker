import { describe, expect, it } from 'vitest';

import { reactionOfferViews } from '@/lib/hooks/battle/attack/use-reaction-window';
import type {
    ReactionOffer,
    ShownReaction,
} from '@/lib/utils/battle/reaction/types';

const opt = {
    id: 'spell:shield',
    kind: 'spell' as const,
    slotLevels: [1],
    label: 'Shield',
};

const offer = (
    reactorId: string,
    dm: boolean,
    answer?: ReactionOffer['answer']
): ReactionOffer => ({
    reactorId,
    dm,
    options: [opt],
    ...(answer !== undefined && { answer }),
});

const shown = (offers: ReactionOffer[]): ShownReaction => ({
    kind: 'reaction',
    windowId: 'w',
    actorId: 'a',
    deadline: '2026-01-01T00:00:00.000Z',
    trigger: { on: 'hitAgainst', attackerId: 'a', targetId: 't' },
    offers,
});

const owners: Record<string, string> = { p1: 'u1', p2: 'u2', npc: 'dm' };

const controlledBy = (id: string) => owners[id];

const nameOf = (id: string) => id;

describe('reactionOfferViews', () => {
    const s = shown([
        offer('p1', false),
        offer('p2', false),
        offer('npc', true),
    ]);

    it('player sees only own non-DM unanswered offers', () => {
        const views = reactionOfferViews(
            s,
            { userId: 'u1', isDM: false },
            controlledBy,
            nameOf
        );

        expect(views.map((v) => v.offer.reactorId)).toEqual(['p1']);
        expect(views[0]).toMatchObject({
            canReact: true,
            passForPlayer: false,
        });
    });

    it('DM sees all, passForPlayer for player-controlled', () => {
        const views = reactionOfferViews(
            s,
            { userId: 'dm', isDM: true },
            controlledBy,
            nameOf
        );

        expect(
            views.map((v) => [v.offer.reactorId, v.canReact, v.passForPlayer])
        ).toEqual([
            ['p1', false, true],
            ['p2', false, true],
            ['npc', true, false],
        ]);
    });

    it('readOnly or no window gives nothing', () => {
        expect(
            reactionOfferViews(
                s,
                { userId: 'dm', isDM: true, readOnly: true },
                controlledBy,
                nameOf
            )
        ).toEqual([]);
        expect(
            reactionOfferViews(
                null,
                { userId: 'dm', isDM: true },
                controlledBy,
                nameOf
            )
        ).toEqual([]);
    });

    it('hides answered offers', () => {
        const views = reactionOfferViews(
            shown([offer('p1', false, 'pass'), offer('p2', false)]),
            { userId: 'dm', isDM: true },
            controlledBy,
            nameOf
        );

        expect(views.map((v) => v.offer.reactorId)).toEqual(['p2']);
    });
});

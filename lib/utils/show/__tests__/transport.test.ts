import { describe, expect, it } from 'vitest';

import { transportState } from '../transport';

import type { ShowState, SlideDeck } from '@/types/media/show';

const deck = {
    id: 'd1',
    slides: [{ id: 's1' }, { id: 's2', hidden: true }, { id: 's3' }],
} as SlideDeck;

const at = (id: string, over: object = {}) =>
    ({ deckId: 'd1', slide: { id }, ...over }) as ShowState;

const off = { prev: false, next: false, curtain: false, end: false };

describe('transportState', () => {
    it('stops at both ends of the deck', () => {
        expect(transportState(at('s1'), deck, false)).toEqual({
            counter: '1/3',
            curtain: false,
            disabled: { ...off, prev: true },
        });
        expect(transportState(at('s3'), deck, false).disabled).toEqual({
            ...off,
            next: true,
        });
    });

    it('steps freely while the deck is still loading', () => {
        expect(transportState(at('s1'), undefined, false)).toEqual({
            counter: '—',
            curtain: false,
            disabled: off,
        });
    });

    it('a battle or a world map without a deck can only be ended', () => {
        const idle = { prev: true, next: true, curtain: false, end: true };

        expect(transportState(null, undefined, false).disabled).toEqual(idle);

        for (const on of [{ battle: { id: 'b' } }, { world: { mapId: 'm' } }])
            expect(
                transportState({ deckId: null, ...on } as unknown as ShowState, undefined, false).disabled
            ).toEqual({ ...idle, end: false });
    });

    it('a request on its way blocks everything', () => {
        expect(transportState(at('s2', { curtain: true }), deck, true)).toMatchObject({
            curtain: true,
            disabled: { prev: true, next: true, curtain: true, end: true },
        });
    });
});

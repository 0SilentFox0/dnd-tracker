import { describe, expect, it } from 'vitest';

import { damageDiceCursor, strikeRoll } from '../strike-rolls';

import { seq } from '@/lib/utils/abilities/__tests__/fixtures';

const request = { singleRoll: undefined, usePerTargetRolls: false };

describe('strikeRoll', () => {
    it('надісланий кидок — не серверний', () => {
        expect(
            strikeRoll(
                { attackRolls: [12] } as never,
                { singleRoll: 12, usePerTargetRolls: false },
                { index: 0, chosenAt: 0, expanded: true },
                seq(0.5)
            )
        ).toEqual({ value: 12, serverRolled: false });
    });

    it('розширена ціль без кидка — докидає сервер', () => {
        expect(
            strikeRoll(
                {} as never,
                request,
                { index: 1, chosenAt: -1, expanded: true },
                seq(0.5)
            )
        ).toEqual({ value: 11, serverRolled: true });
    });
});

describe('damageDiceCursor', () => {
    const own = { slots: [8], pooled: false };

    it("a doubled crit strike does not shift the next target's dice", () => {
        const cursor = damageDiceCursor([5, 6, 2], own, seq(0.5));

        expect(cursor.next().rolls).toEqual([5]);
        cursor.hit(true);
        expect(cursor.next().rolls).toEqual([2]);
    });

    it('a plain hit advances by one set', () => {
        const cursor = damageDiceCursor([5, 2], own, seq(0.5));

        cursor.next();
        cursor.hit();
        expect(cursor.next().rolls).toEqual([2]);
    });

    it('a shared pool goes whole to every strike and counts the dice of the hits', () => {
        const cursor = damageDiceCursor(
            [5, 6, 2],
            { slots: [8], pooled: true },
            seq(0.5)
        );

        cursor.hit(true);
        expect(cursor.next()).toEqual({ rolls: [5, 6, 2], serverRolled: null });
        cursor.hit();
        expect(cursor.used()).toBe(3);
    });
});

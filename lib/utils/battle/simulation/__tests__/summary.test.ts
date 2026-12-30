import { describe, expect, it } from 'vitest';

import { summarize, verdictOf } from '@/lib/utils/battle/simulation/summary';
import type { SimBattle } from '@/lib/utils/battle/simulation/types';

const battle = (won: boolean, rounds = 3): SimBattle => ({
    won,
    finished: true,
    rounds,
    heroes: [{ id: 'a', down: !won, damage: 10, hpShare: won ? 0.5 : 0 }],
});

const side = (wins: number, total = 200, rounds = 3) =>
    Array.from({ length: total }, (_, i) => battle(i < wins, rounds));

describe('verdictOf', () => {
    it('says the change is unseen when every battle is the same', () => {
        expect(verdictOf(side(100), side(100))).toBe('untouched');
    });

    it('tells noise from a real change of the win rate', () => {
        expect(verdictOf(side(100), side(110))).toBe('same');
        expect(verdictOf(side(150), side(110))).toBe('worse');
        expect(verdictOf(side(110), side(150))).toBe('better');
    });

    const spread = (rounds: number[]) =>
        Array.from({ length: 200 }, (_, i) =>
            battle(i < 100, rounds[i % rounds.length])
        );

    it('tells shorter and longer battles when wins do not differ', () => {
        expect(verdictOf(spread([4, 6]), spread([2, 4]))).toBe('shorter');
        expect(verdictOf(spread([2, 4]), spread([4, 6]))).toBe('longer');
        // half a round inside a wide spread is noise
        expect(verdictOf(spread([1, 20]), spread([1, 21]))).toBe('same');
    });

    it('decides constant rounds without a spread', () => {
        expect(verdictOf(side(100, 200, 3), side(110, 200, 4))).toBe('longer');
        expect(verdictOf(side(100), side(110))).toBe('same');
    });

    it('does not judge the rounds of a tiny sample', () => {
        expect(verdictOf(side(5, 10, 3), side(6, 10, 8))).toBe('same');
    });

    it('speaks of wins first', () => {
        expect(verdictOf(side(150, 200, 5), side(110, 200, 3))).toBe('worse');
    });

    it('has nothing to say without battles', () => {
        expect(verdictOf([], [])).toBeNull();
    });
});

describe('summarize', () => {
    it('averages the battles and each hero', () => {
        expect(summarize([battle(true, 2), battle(false, 4)])).toEqual({
            battles: 2,
            unfinished: 0,
            winRate: 0.5,
            rounds: 3,
            standing: 0.5,
            heroes: [{ id: 'a', downRate: 0.5, damage: 10, hpShare: 0.25 }],
        });
    });
});

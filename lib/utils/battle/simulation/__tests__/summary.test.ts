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
        expect(verdictOf(side(100), side(110, 200, 4))).toBe('same');
        expect(verdictOf(side(150), side(110))).toBe('worse');
        expect(verdictOf(side(110), side(150))).toBe('better');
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

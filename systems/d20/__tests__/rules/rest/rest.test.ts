import { describe, expect, it } from 'vitest';

import { poolsOf } from '@/lib/utils/characters/resources/pools';
import { applyRest } from '@/lib/utils/characters/resources/rest';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { d20Rest } from '@/systems/d20/rules/rest/rules';
import type { ResolvedClassEntry } from '@/systems/d20/types/classes';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { CharacterResources } from '@/types/characters/state';

const classes = [
    {
        classId: 'fig',
        level: 4,
        class: { name: 'Воїн', hitDie: 10 },
        subclass: null,
    },
] as unknown as ResolvedClassEntry[];

const opts = {
    rest: d20Rest,
    rules: DEFAULT_RULES,
    classes,
    pools: poolsOf(WFRP_RULES),
};

const tired: CharacterResources = {
    hp: 3,
    tempHp: 4,
    slotsSpent: { '1': 2, pact: 1 },
    hitDiceSpent: { fig: 4 },
    charges: { a: { used: 1, rest: 'short' }, b: { used: 2, rest: 'long' } },
    exhaustion: 2,
};

describe('applyRest', () => {
    it('short: regain-limited long charge gets one use back', () => {
        const r = {
            charges: {
                sw: { used: 2, rest: 'long' as const, regain: 1 },
                once: { used: 1, rest: 'long' as const, regain: 1 },
            },
        };

        expect(applyRest('short', r, opts).charges).toEqual({
            sw: { used: 1, rest: 'long', regain: 1 },
        });
    });

    it('short: pact and short charges back, window opens', () => {
        expect(applyRest('short', tired, opts)).toEqual({
            hp: 3,
            tempHp: 4,
            slotsSpent: { '1': 2 },
            hitDiceSpent: { fig: 4 },
            charges: { b: { used: 2, rest: 'long' } },
            exhaustion: 2,
            shortRestOpen: true,
        });
    });

    it('long: everything back, half hit dice, exhaustion −1, window closes', () => {
        expect(
            applyRest('long', { ...tired, shortRestOpen: true }, opts)
        ).toEqual({ hitDiceSpent: { fig: 2 }, exhaustion: 1 });
    });

    it('long with 2024 hit dice restores all', () => {
        expect(
            applyRest('long', tired, {
                ...opts,
                rules: {
                    ...DEFAULT_RULES,
                    outOfCombat: {
                        ...DEFAULT_RULES.outOfCombat,
                        longRestHitDice: 'all',
                    },
                },
            })
        ).toEqual({ exhaustion: 1 });
    });

    it('long: last exhaustion level disappears', () => {
        expect(applyRest('long', { exhaustion: 1 }, opts)).toEqual({});
    });

    it('dead heroes are skipped by short and long', () => {
        const dead: CharacterResources = {
            hp: 0,
            dead: true,
            slotsSpent: { pact: 1 },
        };

        expect(applyRest('short', dead, opts)).toBe(dead);
        expect(applyRest('long', dead, opts)).toBe(dead);
    });

    it('close only closes the window', () => {
        expect(
            applyRest('close', { hp: 3, shortRestOpen: true }, opts)
        ).toEqual({ hp: 3 });
    });

    it('short, long and close keep fortune', () => {
        for (const action of ['short', 'long', 'close'] as const) {
            expect(
                applyRest(action, { ...tired, fortune: 2 }, opts).fortune
            ).toBe(2);
            expect(
                applyRest(action, { ...tired, fortune: 0 }, opts).fortune
            ).toBe(0);
        }

        expect(applyRest('long', tired, opts)).not.toHaveProperty('fortune');
    });
});

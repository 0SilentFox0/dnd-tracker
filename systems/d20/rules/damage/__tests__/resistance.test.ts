import { describe, expect, it } from 'vitest';

import { d20CombineResistance } from '../resistance';

import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

const rulesOf = (key: string): Ruleset => parseRules(initialRules({ key }));

const fiveE = rulesOf('dnd5e');

const homm = rulesOf('homm');

const flipped = (rules: Ruleset): Ruleset => ({
    ...rules,
    criticals: {
        ...rules.criticals,
        doubleDice: !rules.criticals.doubleDice,
    },
});

describe('d20CombineResistance in the 5e damage model', () => {
    it('collapses equal resistances into one', () => {
        expect(d20CombineResistance([50, 50], fiveE)).toBe(50);
    });

    it('cancels resistance and vulnerability', () => {
        expect(d20CombineResistance([50, -100], fiveE)).toBe(0);
    });

    it('keeps a lone vulnerability', () => {
        expect(d20CombineResistance([-100], fiveE)).toBe(-100);
    });

    it('is neutral without flags', () => {
        expect(d20CombineResistance([], fiveE)).toBe(0);
    });
});

describe('the house rule on crit dice', () => {
    it.each([
        ['dnd5e', fiveE, 50],
        ['a bare d20', rulesOf('d20'), 50],
        ['homm', homm, 100],
    ])('%s: does not touch resistances', (_name, rules, expected) => {
        expect(d20CombineResistance([50, 50], rules)).toBe(expected);
        expect(d20CombineResistance([50, 50], flipped(rules))).toBe(expected);
    });
});

describe('d20CombineResistance in the percent model', () => {
    it('sums resistances', () => {
        expect(d20CombineResistance([15, 20], homm)).toBe(35);
    });

    it('sums resistance and vulnerability', () => {
        expect(d20CombineResistance([25, -50], homm)).toBe(-25);
    });
});

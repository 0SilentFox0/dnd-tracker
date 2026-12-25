import { describe, expect, it } from 'vitest';

import { heroFigures } from '../hero-figures';

import { parseRules } from '@/lib/utils/rules/schema';

const row = {
    level: 1,
    armorClass: 10,
    speed: 30,
    constitution: 10,
    archetype: null,
};

const figures = (key: string, characteristics?: unknown) =>
    heroFigures(
        { ...row, characteristics },
        parseRules({ system: { key } })
    );

describe('heroFigures', () => {
    it.each(['dnd5e', 'homm'])('%s: level, armour class and speed', (key) => {
        expect(figures(key)).toEqual({
            level: 1,
            armorClass: 10,
            speed: 30,
            figures: [],
        });
    });

    it('wfrp: Wounds and Move from the characteristics, no default of a column', () => {
        const base = { s: 35, t: 42, wp: 40 };

        expect(figures('wfrp', { base, move: 5 })).toEqual({
            level: null,
            armorClass: null,
            speed: null,
            figures: [
                { label: { message: 'gameTerms.stats.wounds' }, value: 15 },
                { label: { message: 'gameTerms.stats.move' }, value: 5 },
            ],
        });
    });
});

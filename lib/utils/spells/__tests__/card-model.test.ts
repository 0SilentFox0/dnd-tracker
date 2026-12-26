import { describe, expect, it } from 'vitest';

import {
    spellCardModel,
    spellDiceLabel,
    splitComponents,
    splitDuration,
    splitHigherLevels,
} from '../card-model';

import type { Spell } from '@/types/content/spells';

const spell = (over: Partial<Spell> = {}): Spell =>
    ({
        id: 's1',
        name: 'Fire Bolt',
        level: 0,
        description: 'You hurl a mote of fire. A creature takes damage. More text.',
        groupId: null,
        icon: null,
        dice: 1,
        cost: 'action',
        targeting: { kind: 'enemy', range: 120 },
        resolution: { kind: 'auto' },
        spellEffects: [],
        raceModifiers: [],
        ...over,
    }) as Spell;

describe('spellCardModel', () => {
    it('maps a cantrip', () => {
        const m = spellCardModel(spell());

        expect(m.level).toBe(0);
        expect(m.timeLabelKey).toBe('action');
        expect(m.range).toBe('120');
        expect(m.damage).toBe('1d6');
        expect(m.lead).toBe('You hurl a mote of fire.');
    });

    it('survives a spell without casting, ritual or concentration fields', () => {
        const m = spellCardModel(spell({ casting: undefined, ritual: undefined, concentration: undefined }));

        expect(m.ritual).toBe(false);
        expect(m.concentration).toBe(false);
    });

    it('has no damage for utility spells and self range for self', () => {
        const m = spellCardModel(spell({ dice: 0, targeting: { kind: 'self' } }));

        expect(m.damage).toBeNull();
        expect(m.range).toBe('self');
    });

    it('has null range for formula ranges and for missing range', () => {
        expect(spellCardModel(spell({ targeting: { kind: 'enemy' } })).range).toBeNull();
    });

    it('returns an empty class list and null lead without data', () => {
        const m = spellCardModel(spell({ lists: undefined, description: null }));

        expect(m.classes).toEqual([]);
        expect(m.lead).toBeNull();
    });

    it('lists classes and component letters', () => {
        const m = spellCardModel(
            spell({ lists: ['Wizard', 'Sorcerer'], componentFlags: { v: true, s: true, m: false } })
        );

        expect(m.classes).toEqual(['Wizard', 'Sorcerer']);
        expect(m.components).toBe('V S');
    });

    it('prefers custom casting text', () => {
        expect(spellCardModel(spell({ casting: { text: '1 minute' } })).timeLabelKey).toBe('1 minute');
    });
});

describe('spellCardModel flags', () => {
    it('reads concentration and ritual from the row', () => {
        const m = spellCardModel(spell({ concentration: true, ritual: true }));

        expect(m.concentration).toBe(true);
        expect(m.ritual).toBe(true);
    });
});

describe('spellCardModel from the imported header', () => {
    const head =
        'Level 1 Abjuration · Casting Time: Action · Range: 30 feet · Components: V, S, M (a pinch of dust) · Duration: 1 hour · Classes: Wizard';

    it('prefers header facts and exposes duration and school', () => {
        const m = spellCardModel(spell({ description: `${head}\n\nA shimmering field. More.`, lists: [] }));

        expect(m.timeLabelKey).toBe('Action');
        expect(m.range).toBe('30 feet');
        expect(m.duration).toBe('1 hour');
        expect(m.components).toBe('V, S, M');
        expect(m.material).toBe('a pinch of dust');
        expect(m.school).toBe('Level 1 Abjuration');
        expect(m.classes).toEqual(['Wizard']);
        expect(m.lead).toBe('A shimmering field.');
    });
});

describe('splitDuration', () => {
    it('splits English concentration', () => {
        expect(splitDuration('Concentration, up to 1 minute')).toEqual({
            duration: '1 minute',
            concentration: true,
        });
    });

    it('splits Ukrainian concentration', () => {
        expect(splitDuration('Концентрація, до 1 хвилини')).toEqual({
            duration: '1 хвилини',
            concentration: true,
        });
    });

    it('keeps plain durations', () => {
        expect(splitDuration('1 hour')).toEqual({ duration: '1 hour', concentration: false });
        expect(splitDuration(null)).toEqual({ duration: null, concentration: false });
    });

    it('sets the model concentration flag', () => {
        const m = spellCardModel(
            spell({ description: 'Level 1 Abjuration · Casting Time: Action · Range: 30 feet · Components: V, S · Duration: Concentration, up to 1 minute · Classes: Wizard\n\nText.' })
        );

        expect(m.concentration).toBe(true);
        expect(m.duration).toBe('1 minute');
    });
});

describe('splitComponents', () => {
    it('extracts the material text', () => {
        expect(splitComponents('V, S, M (a bell and silver wire)')).toEqual({
            components: 'V, S, M',
            material: 'a bell and silver wire',
        });
    });

    it('keeps components without parentheses', () => {
        expect(splitComponents('V, S')).toEqual({ components: 'V, S', material: null });
    });
});

describe('spellDiceLabel', () => {
    it('formats dice with an optional bonus and count override', () => {
        expect(spellDiceLabel({ dice: 8, dieSides: 6 })).toBe('8d6');
        expect(spellDiceLabel({ dice: 2, dieSides: 8, damageBonus: 3 })).toBe('2d8+3');
        expect(spellDiceLabel({ dice: 2 }, 5)).toBe('5d6');
        expect(spellDiceLabel({ dice: 0 })).toBeNull();
    });
});

describe('splitHigherLevels', () => {
    it.each([
        'Using a Higher-Level Spell Slot.',
        'Cantrip Upgrade.',
        'Використання комірки заклинань вищого рівня.',
        '**На вищих рівнях.**',
    ])('splits on %s', (heading) => {
        expect(splitHigherLevels(`Main text.\n\n${heading} More dice.`)).toEqual({
            main: 'Main text.',
            higher: 'More dice.',
        });
    });

    it('returns null without a heading', () => {
        expect(splitHigherLevels('Just text.')).toEqual({
            main: 'Just text.',
            higher: null,
        });
    });
});

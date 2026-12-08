import { describe, expect, it } from 'vitest';

import { spellCardModel } from '../card-model';

import type { Spell } from '@/types/spells';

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

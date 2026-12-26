import { describe, expect, it } from 'vitest';

import {
    classesLabel,
    classSpellcastingAbility,
    classTotalLevel,
    hitDiceLabel,
    subclassesLabel,
} from '@/systems/d20/rules/classes/derive';
import { classSaves } from '@/systems/d20/rules/classes/saves';
import type {
    GameClassData,
    ResolvedClassEntry,
} from '@/systems/d20/types/classes';

const cls = (over: Partial<GameClassData> = {}): GameClassData => ({
    id: 'c',
    name: 'Клас',
    icon: null,
    color: null,
    hitDie: 8,
    savingThrows: [],
    proficiencies: { armor: [], weapons: [], tools: [] },
    skillChoices: { count: 0, from: [] },
    caster: 'none',
    spellcastingAbility: null,
    features: [],
    subclassLevel: null,
    subclasses: [],
    ...over,
});

const e = (c: GameClassData, level: number): ResolvedClassEntry => ({
    classId: c.id,
    level,
    class: c,
    subclass: null,
});

describe('class derived stats', () => {
    it('saves: union of first class and manual', () =>
        expect(
            classSaves(
                [
                    e(cls({ savingThrows: ['strength', 'constitution'] }), 1),
                    e(cls({ savingThrows: ['wisdom', 'charisma'] }), 1),
                ],
                { dexterity: true, wisdom: false }
            )
        ).toEqual(['strength', 'dexterity', 'constitution']));

    it('spellcasting ability falls back to first caster class', () => {
        const entries = [
            e(cls({ caster: 'none' }), 1),
            e(cls({ caster: 'pact', spellcastingAbility: 'charisma' }), 1),
        ];

        expect(classSpellcastingAbility(entries, null)).toBe('charisma');
        expect(classSpellcastingAbility(entries, 'wisdom')).toBe('wisdom');
        expect(classSpellcastingAbility(entries, 'bogus')).toBe('charisma');
    });

    it('labels', () => {
        expect(
            classesLabel([
                e(cls({ name: 'Воїн' }), 5),
                e(cls({ name: 'Чарівник' }), 2),
            ])
        ).toBe('Воїн 5 / Чарівник 2');
        expect(
            hitDiceLabel([e(cls({ hitDie: 10 }), 5), e(cls({ hitDie: 6 }), 2)])
        ).toBe('5d10 + 2d6');
        expect(subclassesLabel([e(cls(), 1)])).toBeNull();
        expect(
            subclassesLabel([
                {
                    ...e(cls(), 3),
                    subclass: { id: 'a', name: 'Чемпіон', features: [] },
                },
                {
                    ...e(cls(), 3),
                    subclass: { id: 'b', name: 'Пакт клинка', features: [] },
                },
            ])
        ).toBe('Чемпіон, Пакт клинка');
    });

    it('total level counts unknown classes', () =>
        expect(
            classTotalLevel([
                { classId: 'a', level: 3 },
                { classId: 'gone', level: 2 },
            ])
        ).toBe(5));

    it('saves: початковий клас — лише entries[0]; видалений перший нічого не передає наступним', () => {
        const dangling = {
            classId: 'x',
            level: 1,
            class: null,
            subclass: null,
        } as ResolvedClassEntry;

        expect(
            classSaves(
                [dangling, e(cls({ savingThrows: ['strength'] }), 1)],
                {}
            )
        ).toEqual([]);
    });
});

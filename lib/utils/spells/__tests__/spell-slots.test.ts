import { describe, expect, it } from 'vitest';

import {
    calculateCharacterSpellSlots,
    calculateSpellSlotGain,
    calculateSpellSlotsForLevel,
    fullSpellSlots,
    hasNoSpellSlots,
    hasSpellSlotProgression,
    NO_SPELL_SLOTS,
} from '../spell-slots';

import { RACES } from '@/data/library/races';
import type { SpellSlotProgression } from '@/types/races';

describe('calculateCharacterSpellSlots', () => {
    it('рівень 1: завжди тільки 2 слоти 1 рівня (без слотів 2–5)', () => {
        const r = calculateCharacterSpellSlots(1);

        expect(r['1'].max).toBe(2);
        expect(r['1'].current).toBe(0);
        expect(Object.keys(r)).toEqual(['1']);
    });

    it('рівень 2: +1 регулярний слот', () => {
        const r = calculateCharacterSpellSlots(2);

        expect(r['1'].max).toBe(3); // 2 + 1
    });

    it('рівень 5: слот високого рівня (4)', () => {
        const r = calculateCharacterSpellSlots(5);

        expect(r['4'].max).toBe(1);
        expect(r['1'].max).toBeGreaterThanOrEqual(2);
    });

    it('рівень 10: слот рівня 5', () => {
        const r = calculateCharacterSpellSlots(10);

        expect(r['5'].max).toBe(1);
    });

    it("повертає порожній об'єкт для рівня 0", () => {
        const r = calculateCharacterSpellSlots(0);

        expect(Object.keys(r).length).toBe(0);
    });
});

describe('calculateSpellSlotsForLevel', () => {
    it('повертає порожні слоти для рівня 0 при наявній програмації', () => {
        const progression: SpellSlotProgression[] = [
            { level: 1, slots: 2 },
            { level: 2, slots: 1 },
        ];

        const result = calculateSpellSlotsForLevel(0, 20, progression);

        expect(result['1'].max).toBe(0);
        expect(result['2'].max).toBe(0);
    });

    it('при порожній програмації використовує character slots', () => {
        const result = calculateSpellSlotsForLevel(5, 20, []);

        expect(result['1'].max).toBeGreaterThanOrEqual(2);
        expect(result['4'].max).toBe(1);
    });

    it('заповнює слоти для рівня та програмації', () => {
        const progression: SpellSlotProgression[] = [
            { level: 1, slots: 4 },
            { level: 2, slots: 2 },
            { level: 3, slots: 1 },
        ];

        const result = calculateSpellSlotsForLevel(10, 20, progression);

        expect(result['1'].max).toBeGreaterThanOrEqual(0);
        expect(result['2'].max).toBeGreaterThanOrEqual(0);
        expect(result['3'].max).toBeGreaterThanOrEqual(0);
    });
});

describe('бібліотечна програмація рас 4/3/3/2/1', () => {
    const slotsAt = (level: number) =>
        Object.fromEntries(
            Object.entries(
                calculateSpellSlotsForLevel(
                    level,
                    20,
                    RACES[0].spellSlotProgression
                )
            ).map(([k, v]) => [k, v.max])
        );

    it('кожна раса бібліотеки має однакову програмацію', () => {
        for (const race of RACES.filter((r) => r.key !== 'orcs'))
            expect(race.spellSlotProgression).toEqual(
                RACES[0].spellSlotProgression
            );
    });

    it('орки явно позначені як раса без комірок закляттів', () => {
        expect(
            RACES.find((r) => r.key === 'orcs')?.spellSlotProgression
        ).toEqual(NO_SPELL_SLOTS);
    });

    it.each([
        [1, { '1': 2, '2': 0, '3': 0, '4': 0, '5': 0 }],
        [5, { '1': 4, '2': 3, '3': 2, '4': 0, '5': 0 }],
        [9, { '1': 4, '2': 3, '3': 3, '4': 2, '5': 1 }],
        [13, { '1': 4, '2': 3, '3': 3, '4': 2, '5': 1 }],
        [17, { '1': 4, '2': 3, '3': 3, '4': 2, '5': 1 }],
    ])('герой рівня %i', (level, expected) => {
        expect(slotsAt(level)).toEqual(expected);
    });
});

describe('calculateSpellSlotsForLevel: крайні випадки', () => {
    it('рівень нижче 1 — порожні слоти і з програмацією, і без', () => {
        const progression = RACES[0].spellSlotProgression;

        for (const level of [0, -1]) {
            for (const p of [progression, []]) {
                expect(
                    Object.values(
                        calculateSpellSlotsForLevel(level, 20, p)
                    ).every((v) => v.max === 0)
                ).toBe(true);
            }
        }
    });

    it('програмація з самих нулів (типова з форми раси) — як без програмації', () => {
        const zeros = [1, 2, 3, 4, 5].map((level) => ({ level, slots: 0 }));

        expect(calculateSpellSlotsForLevel(9, 20, zeros)).toEqual(
            calculateSpellSlotsForLevel(9, 20, [])
        );
        expect(hasSpellSlotProgression(zeros)).toBe(false);
        expect(hasSpellSlotProgression(RACES[0].spellSlotProgression)).toBe(
            true
        );
    });

    it('fullSpellSlots: без нульових рівнів, current = max', () => {
        expect(fullSpellSlots(5, RACES[0].spellSlotProgression)).toEqual({
            '1': { max: 4, current: 4 },
            '2': { max: 3, current: 3 },
            '3': { max: 2, current: 2 },
        });
    });
});

describe('NO_SPELL_SLOTS (explicit "no slots", unlike an unset progression)', () => {
    it('is told apart from unset, empty and all-zero form defaults', () => {
        const zeros = [1, 2, 3, 4, 5].map((level) => ({ level, slots: 0 }));

        expect(hasNoSpellSlots(NO_SPELL_SLOTS)).toBe(true);
        expect(hasNoSpellSlots(zeros)).toBe(false);
        expect(hasNoSpellSlots([])).toBe(false);
        expect(hasNoSpellSlots(null)).toBe(false);
        expect(hasNoSpellSlots([...NO_SPELL_SLOTS, { level: 1, slots: 2 }])).toBe(
            false
        );
    });

    it.each([1, 5, 9, 20])('gives no slots at level %i', (level) => {
        expect(
            Object.values(
                calculateSpellSlotsForLevel(level, 20, NO_SPELL_SLOTS)
            ).every((v) => v.max === 0)
        ).toBe(true);
        expect(fullSpellSlots(level, NO_SPELL_SLOTS)).toEqual({});
    });

    it('a level-up gains no slots', () => {
        expect(calculateSpellSlotGain(1, 9, 20, NO_SPELL_SLOTS)).toEqual({});
    });

    it('real slots in the progression win over the marker', () => {
        expect(
            fullSpellSlots(1, [...NO_SPELL_SLOTS, { level: 1, slots: 2 }])
        ).toEqual({ '1': { max: 2, current: 2 } });
    });
});

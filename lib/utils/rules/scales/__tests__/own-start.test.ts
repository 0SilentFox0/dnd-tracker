import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { recoverScales } from '@/lib/utils/characters/resources/scales';
import { ownStart, settleOwnStarts } from '@/lib/utils/rules/scales/own-start';
import { parseRules } from '@/lib/utils/rules/schema';
import { withForeignCharacteristics } from '@/lib/utils/rules/systems/columns/foreign-characteristics';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { toUnit } from '@/lib/utils/units/to-unit';

const rules = parseRules({ system: { key: 'homm' } });

const courage = rules.scales.list.find((s) => s.id === 'courage')!;

const STORED = { ext: { morale: { value: 2 } } };

describe('the own start of a scale', () => {
    it.each([
        ['own', { ext: { ...STORED.ext, scales: { courage: -1 } } }, -1],
        ['legacy', STORED, 2],
        ['none', {}, 0],
        ['clamped', { ext: { morale: { value: 9 } } }, 3],
    ])('is read from the right place: %s', (_name, characteristics, value) => {
        expect(ownStart(courage, characteristics)).toBe(value);
    });

    it('is where recovery to the start leads', () => {
        const always = {
            scales: {
                ...rules.scales,
                list: [
                    {
                        ...courage,
                        keep: 'always' as const,
                        recovery: [
                            { on: 'longRest' as const, to: 'start' as const },
                        ],
                    },
                ],
            },
        };

        const out = recoverScales(
            { scales: { courage: -3 } } as never,
            always,
            'longRest',
            1,
            STORED
        );

        expect(out.scales?.courage).toBe(2);
    });
});

describe('the own start of a creature', () => {
    const row = (characteristics: unknown) =>
        ({ id: 'u', characteristics }) as never;

    const save = (given: object, stored: object = STORED) =>
        withForeignCharacteristics(ruleSystemOf(rules), { given, stored });

    it('reaches the form from the stored row', () => {
        const stored = row(structuredClone(STORED));

        expect(ownStart(courage, toUnit(stored).characteristics)).toBe(2);
        expect(stored).toEqual(row(STORED));
    });

    it('is stored as before after an untouched save', () => {
        const sent = toUnit(row(STORED)).characteristics!;

        expect(save(sent)).toEqual(STORED);
    });

    it('is cleared by an explicit null', () => {
        expect(save({ ext: { scales: { courage: null } } })).toEqual({});
    });

    it('clears an own start without an old one', () => {
        expect(
            save(
                { ext: { scales: { courage: null } } },
                { ext: { scales: { courage: 1 } } }
            )
        ).toEqual({});
    });

    it('stays when the client does not send the field', () => {
        expect(save({})).toBeUndefined();
    });

    it('never stores a null on a new row', () => {
        expect(settleOwnStarts({ ext: { scales: { courage: null } } })).toEqual(
            {}
        );
    });
});

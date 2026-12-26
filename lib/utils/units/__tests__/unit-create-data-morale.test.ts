import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { createUnitSchema } from '@/lib/schemas/content/units';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    storedColumnUpdate,
    storedColumnWrite,
} from '@/lib/utils/rules/systems/columns/stored-columns';
import { unitCreateData } from '@/lib/utils/units/unit-create-data';

const campaignOf = (key: string) => {
    const rules = parseRules({ system: { key } });

    return { rules, system: ruleSystemOf(rules) };
};

const homm = campaignOf('homm');

describe('morale stored in ext', () => {
    it('unit create writes ext.morale.value and no column', () => {
        const data = createUnitSchema.parse({ name: 'U', morale: 2 });

        const out = unitCreateData('c1', data, homm);

        expect(out).not.toHaveProperty('morale');
        expect(out.characteristics).toMatchObject({
            ext: { morale: { value: 2 } },
        });
    });

    it('keeps other characteristics and ext keys', () => {
        const out = storedColumnUpdate(
            { characteristics: { strength: 9, ext: { other: { a: 1 } } } },
            'morale',
            -1
        );

        expect(out).toEqual({
            characteristics: {
                strength: 9,
                ext: { other: { a: 1 }, morale: { value: -1 } },
            },
        });
    });

    it('a system without the module still writes the ext value (readers prefer it)', () => {
        expect(
            storedColumnUpdate({ characteristics: { ws: 3 } }, 'morale', 2)
        ).toEqual({
            characteristics: { ws: 3, ext: { morale: { value: 2 } } },
        });
    });

    it.each(['dnd5e', 'wfrp'])(
        'unit create in %s leaves a zero out and keeps a value of an exported row',
        (key) => {
            const create = (morale: number) =>
                unitCreateData(
                    'c1',
                    createUnitSchema.parse({ name: 'U', morale }),
                    campaignOf(key)
                ).characteristics;

            expect(create(0) ?? {}).not.toHaveProperty('ext');
            expect(create(2)).toMatchObject({ ext: { morale: { value: 2 } } });
        }
    );

    it('a zero of a module outside the composition does not touch the stored value', () => {
        const row = { characteristics: { ext: { morale: { value: 3 } } } };

        expect(
            storedColumnWrite(campaignOf('wfrp').rules, row, 'morale', 0)
        ).toEqual({});
        expect(storedColumnWrite(homm.rules, row, 'morale', 0)).toEqual({
            characteristics: { ext: { morale: { value: 0 } } },
        });
    });

    it('a unit created with no morale stores nothing: the legacy column is never created empty', () => {
        const data = createUnitSchema.parse({ name: 'U' });

        expect(
            unitCreateData('c1', data, homm).characteristics ?? {}
        ).not.toHaveProperty('ext');
    });
});

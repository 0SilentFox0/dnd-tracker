import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import demo5e from '@/data/templates/demo-5e/rules.json';
import heroesHomm from '@/data/templates/heroes-homm/rules.json';
import srd from '@/data/templates/srd-5.2/rules.json';
import { DEMO_RULES } from '@/lib/server/demo/pack';
import { keepOwnScales } from '@/lib/utils/characters/resources/scales';
import {
    mergeRules,
    parseRules,
    parseStrictRules,
} from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';
import {
    keepStoredColumns,
    storedColumnWrite,
} from '@/lib/utils/rules/systems/columns/stored-columns';

const OLD = { system: { key: 'homm', modules: ['morale'] } };

const save = (from: object, patch: object) => {
    const result = mergeRules(parseRules(from), patch as never, from);

    if (!result.ok) throw new Error(JSON.stringify(result));

    return result.stored as object;
};

const courage = (stored: object) =>
    parseRules(stored).scales.list.filter((s) => s.ready === 'courage');

const mechanics = (stored: object) =>
    parseRules(stored).customMechanics.list.flatMap((m) =>
        m.ready === 'courage' || m.ready === 'panic' ? [m.ready] : []
    );

describe('saving a campaign that had the morale module', () => {
    it('keeps the scale when the next save no longer lists the module', () => {
        const first = save(OLD, { system: { key: 'homm', modules: [] } });

        const second = save(first, { system: { key: 'homm', modules: [] } });

        for (const stored of [first, second]) {
            expect(courage(stored)).toMatchObject([{ enabled: true }]);
            expect(mechanics(stored)).toEqual(['courage', 'panic']);
        }
    });

    it('gives the scale on a change from dnd5e to homm', () => {
        const stored = save(
            { system: { key: 'dnd5e' } },
            { system: { key: 'homm' } }
        );

        expect(courage(stored)).toMatchObject([{ enabled: true }]);
        expect(mechanics(stored)).toEqual(['courage', 'panic']);
    });

    it.each([
        ['switched off', { ...OLD, morale: { enabled: false, cap: 3 } }, 1],
        [
            'removed by the DM',
            { system: { key: 'homm', modules: [] as string[] } },
            0,
        ],
    ])('keeps a module %s that way over two saves', (_name, raw, scales) => {
        const patch = { system: { key: 'homm', modules: [] } };

        const stored = save(save(raw, patch), patch);

        expect(courage(stored)).toHaveLength(scales);
        expect(courage(stored).filter((s) => s.enabled)).toEqual([]);
    });

    it('leaves the retired module out of the composition', () => {
        expect(composition(parseRules(OLD).system).modules).not.toContain(
            'morale'
        );
    });
});

describe('packs', () => {
    it('import reads the published homm pack with the scale and both mechanics', () => {
        const rules = parseStrictRules(heroesHomm);

        expect(rules.scales.list).toMatchObject([{ ready: 'courage' }]);
        expect(mechanics(rules)).toEqual(['courage', 'panic']);
    });

    it('export and import of a campaign that had the module keep one scale', () => {
        const exported = parseStrictRules(OLD);

        expect(parseStrictRules(JSON.parse(JSON.stringify(exported)))).toEqual(
            exported
        );
        expect(exported.scales.list).toHaveLength(1);
    });

    it.each([
        ['demo-5e', demo5e],
        ['srd-5.2', srd],
        ['the demo campaign', DEMO_RULES],
    ])('%s gets no scale', (_name, raw) => {
        expect(parseStrictRules(raw).scales.list).toEqual([]);
    });
});

describe('the own start value in the place the module kept it', () => {
    const rules = { system: { key: 'homm' } };

    const stored = { ext: { morale: { value: 2 } } };

    it('is never created empty, and is overwritten by a zero', () => {
        expect(
            storedColumnWrite(rules, { characteristics: {} }, 'morale', 0)
        ).toEqual({});
        expect(
            storedColumnWrite(rules, { characteristics: stored }, 'morale', 0)
        ).toEqual({ characteristics: { ext: { morale: { value: 0 } } } });
    });

    it('survives a write of characteristics that leaves it out', () => {
        expect(keepStoredColumns({ ext: {} }, stored)).toMatchObject(stored);
    });

    it('is not changed by a player', () => {
        expect(
            keepOwnScales({ ext: { morale: { value: 3 } } }, stored)
        ).toEqual(stored);
        expect(keepOwnScales({ ext: { morale: { value: 3 } } }, {})).toEqual(
            {}
        );
    });
});

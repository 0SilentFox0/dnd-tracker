import { describe, expect, it } from 'vitest';

import {
    mergeRules,
    parseRules,
    RulesetPatchSchema,
} from '@/lib/utils/rules/schema';

const mechanic = (id: string, over: object = {}, ability: object = {}) => ({
    id,
    name: 'Courage',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'a',
        name: 'Courage',
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'note', text: 'x' }],
        ...ability,
    },
    ...over,
});

const stored = (list?: unknown) => ({
    system: { key: 'dnd5e' },
    ...(list !== undefined && { customMechanics: { list } }),
});

const errorsOf = (list: unknown[]) =>
    RulesetPatchSchema.safeParse({ customMechanics: { list } }).error?.issues.map(
        (i) => i.message
    ) ?? [];

describe('customMechanics section', () => {
    it('is empty without the section', () => {
        expect(parseRules(stored()).customMechanics.list).toEqual([]);
    });

    it('keeps the good entries of a stored list, the first of each id', () => {
        const rules = parseRules(
            stored([
                mechanic('one'),
                { id: 'broken' },
                mechanic('one', { name: 'Copy' }),
                mechanic('two'),
            ])
        );

        expect(rules.customMechanics.list.map((m) => [m.id, m.name])).toEqual([
            ['one', 'Courage'],
            ['two', 'Courage'],
        ]);
    });

    it.each([
        ['a repeated id', [mechanic('one'), mechanic('one')]],
        ['31 entries', Array.from({ length: 31 }, (_, i) => mechanic(`m${i}`))],
    ])('rejects %s in a patch and in a merge', (_, list) => {
        expect(errorsOf(list)).not.toEqual([]);
        expect(
            mergeRules(parseRules(stored()), { customMechanics: { list } }).ok
        ).toBe(false);
    });

    it.each([
        ['the rest trigger', { trigger: { event: 'rest', rest: 'long' } }],
        ['a pool', { limits: { pool: { key: 'ki', cost: 1 } } }],
        ['uses per rest', { limits: { perRest: { rest: 'long', uses: 1 } } }],
        ['a hidden chance', { limits: { chance: 50 } }],
        ['a save', { save: { ability: 'wisdom', dc: 10 } }],
        [
            'a class column',
            {
                effects: [
                    {
                        kind: 'modifyStat',
                        stat: 'maxHp',
                        flat: { scale: 'rage' },
                    },
                ],
            },
        ],
        [
            'a random effect',
            {
                effects: [
                    {
                        kind: 'randomOf',
                        options: [
                            { kind: 'note', text: 'a' },
                            { kind: 'note', text: 'b' },
                        ],
                    },
                ],
            },
        ],
    ])('rejects %s', (_, ability) => {
        expect(errorsOf([mechanic('one', {}, ability)])).toContain(
            'rules.validation.mechanicField'
        );
    });

    it('accepts a plain mechanic with a round limit', () => {
        expect(
            errorsOf([mechanic('one', {}, { limits: { perRound: 1 } })])
        ).toEqual([]);
    });
});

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
    system: { key: 'd20' },
    ...(list !== undefined && { customMechanics: { list } }),
});

const errorsOf = (list: unknown[]) =>
    RulesetPatchSchema.safeParse({
        customMechanics: { list },
    }).error?.issues.map((i) => i.message) ?? [];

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
        ['the effect expiry trigger', { trigger: { event: 'effectExpired' } }],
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

    const checkOf = (dice: string) => ({
        effects: [
            {
                kind: 'check',
                dice,
                atLeast: 5,
                success: [{ kind: 'note', text: 'x' }],
            },
        ],
    });

    it.each(['101d6', '1d1001', '0d6', '2d0'])(
        'rejects check dice %s nobody can enter',
        (dice) => {
            expect(errorsOf([mechanic('one', {}, checkOf(dice))])).toContain(
                'abilities.validation.checkDice'
            );
        }
    );

    it('accepts the largest dice that can be entered', () => {
        expect(errorsOf([mechanic('one', {}, checkOf('100d1000'))])).toEqual(
            []
        );
    });

    it('drops a description stored by an earlier build', () => {
        const [kept] = parseRules(
            stored([mechanic('one', { description: 'old' })])
        ).customMechanics.list;

        expect(kept.id).toBe('one');
        expect(kept).not.toHaveProperty('description');
    });
});

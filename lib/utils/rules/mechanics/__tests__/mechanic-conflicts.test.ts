import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { mechanicConflicts } from '@/lib/utils/rules/mechanics/mechanic-conflicts';
import { MECHANIC_TEMPLATES } from '@/lib/utils/rules/mechanics/mechanic-templates';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { parseRules } from '@/lib/utils/rules/schema';

const dnd = parseRules({ system: { key: 'dnd5e' } });

const courage = MECHANIC_TEMPLATES[0].build('Courage', dnd);

const named = (id: string, over: Partial<CustomMechanic> = {}) => ({
    ...courage,
    id,
    ...over,
});

const rules = (list: CustomMechanic[], key = 'dnd5e') => ({
    ...parseRules({ system: { key } }),
    customMechanics: { list },
});

describe('MECHANIC_TEMPLATES', () => {
    it.each(MECHANIC_TEMPLATES)('$id passes the mechanic schema', (t) => {
        expect(
            CustomMechanicSchema.safeParse(t.build('Name', dnd)).success
        ).toBe(true);
    });

    it.each([
        ['dnd5e', { formula: 'wis_mod' }],
        ['wfrp', undefined],
    ])('the courage bonus in %s', (key, bonus) => {
        const built = MECHANIC_TEMPLATES[0].build(
            'Courage',
            parseRules({ system: { key } })
        );

        expect(built.ability.effects[0]).toHaveProperty('kind', 'check');
        expect((built.ability.effects[0] as { bonus?: unknown }).bonus).toEqual(
            bonus
        );
    });
});

describe('mechanicConflicts', () => {
    it('two extra turns for the same participants', () => {
        expect(
            mechanicConflicts(
                rules([named('a'), named('b', { appliesTo: 'units' })])
            )
        ).toEqual([{ code: 'extraTurnTwice', mechanicIds: ['a', 'b'] }]);
    });

    it.each([
        [
            'heroes and units apart',
            [
                named('a', { appliesTo: 'heroes' }),
                named('b', { appliesTo: 'units' }),
            ],
        ],
        ['one is off', [named('a'), named('b', { enabled: false })]],
        ['a single one', [named('a')]],
    ])('no conflict: %s', (_, list) => {
        expect(mechanicConflicts(rules(list))).toEqual([]);
    });

    const readyCourage = () =>
        parseRules({ system: { key: 'homm' } }).customMechanics.list.find(
            (m) => m.ready === 'courage'
        )!;

    it('names the ready courage mechanic that already gives an extra turn', () => {
        expect(
            mechanicConflicts(rules([named('a'), readyCourage()], 'homm'))
        ).toEqual([{ code: 'extraTurnTwice', mechanicIds: ['a', 'courage'] }]);
    });

    it('is silent about the ready mechanic switched off', () => {
        expect(
            mechanicConflicts(
                rules(
                    [named('a'), { ...readyCourage(), enabled: false }],
                    'homm'
                )
            )
        ).toEqual([]);
    });

    it('marks an effect of a module that is off, nested too', () => {
        const effects = [
            {
                kind: 'check',
                dice: '1d20',
                atLeast: 10,
                success: [{ kind: 'stabilize' }],
            },
        ] as unknown as CustomMechanic['ability']['effects'];

        const list = [named('a', { ability: { ...courage.ability, effects } })];

        expect(mechanicConflicts(rules(list, 'd20'))).toEqual([
            { code: 'effectOff', mechanicIds: ['a'] },
        ]);
        expect(mechanicConflicts(rules(list, 'homm'))).toEqual([]);
    });
});

const counter = MECHANIC_TEMPLATES[1].build('Counter', dnd);

const strike = (
    id: string,
    over: Partial<CustomMechanic> = {},
    usesReaction = true
): CustomMechanic => ({
    ...counter,
    id,
    ...over,
    ability: {
        ...counter.ability,
        effects: [{ kind: 'strikeBack', usesReaction }],
    } as unknown as CustomMechanic['ability'],
});

describe('mechanicConflicts: strike back', () => {
    it('two counter blows for the same participants', () => {
        expect(mechanicConflicts(rules([strike('a'), strike('b')]))).toEqual([
            { code: 'strikeBackTwice', mechanicIds: ['a', 'b'] },
        ]);
    });

    it('heroes and units do not answer twice', () => {
        expect(
            mechanicConflicts(
                rules([
                    strike('a', { appliesTo: 'heroes' }),
                    strike('b', { appliesTo: 'units' }),
                ])
            )
        ).toEqual([]);
    });

    it('warns about a strike back with neither reaction nor limit', () => {
        expect(mechanicConflicts(rules([strike('a', {}, false)]))).toEqual([
            { code: 'strikeBackUnlimited', mechanicIds: ['a'] },
        ]);
    });

    it.each([
        { perRound: 1 },
        { perTurn: 1 },
        { perBattle: 2 },
        { cooldownRounds: 1 },
    ])('a limit is enough: %o', (limits) => {
        const free = strike('a', {}, false);

        const limited = { ...free, ability: { ...free.ability, limits } };

        expect(mechanicConflicts(rules([limited]))).toEqual([]);
    });
});

describe('mechanicConflicts: free strike', () => {
    const template = MECHANIC_TEMPLATES.find((t) => t.id === 'freeStrike')!;

    const free = template.build('Free strike', dnd);

    it('is silent for a stored list that still names the removed module', () => {
        const base = rules([free]);

        const stored = {
            ...base,
            system: { ...base.system, modules: ['opportunity'] },
        };

        expect(mechanicConflicts(stored)).toEqual([]);
    });

    it('warns when the template stands next to the ready mechanic', () => {
        const ready = READY_MECHANICS.opportunity.build(dnd);

        expect(mechanicConflicts(rules([ready, free]))).toEqual([
            { code: 'freeStrikeTwice', mechanicIds: [ready.id, free.id] },
        ]);
    });

    const provoked = {
        ...free,
        id: 'provoked',
        ability: {
            ...free.ability,
            trigger: { event: 'opportunity', on: 'critical' },
        },
    } as CustomMechanic;

    it('is silent when the two never meet the same opportunity', () => {
        const leaving = {
            ...free,
            ability: {
                ...free.ability,
                trigger: { event: 'opportunity', on: 'leaveReach' },
            },
        } as CustomMechanic;

        expect(mechanicConflicts(rules([leaving, provoked]))).toEqual([]);
    });

    it('warns when one of the two takes every opportunity', () => {
        const always = {
            ...provoked,
            id: 'always',
            ability: {
                ...free.ability,
                trigger: { event: 'opportunity', on: 'any' },
            },
        } as CustomMechanic;

        expect(mechanicConflicts(rules([provoked, always]))).toEqual([
            {
                code: 'freeStrikeTwice',
                mechanicIds: ['provoked', 'always'],
            },
        ]);
    });

    it('offers the template only to a base with free strikes', () => {
        expect(template.offered?.(dnd)).toBe(true);
        expect(
            template.offered?.(parseRules({ system: { key: 'wfrp' } }))
        ).toBe(false);
    });
});

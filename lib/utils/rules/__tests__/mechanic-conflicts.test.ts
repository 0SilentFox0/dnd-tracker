import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/custom-mechanics';
import { mechanicConflicts } from '@/lib/utils/rules/mechanic-conflicts';
import { MECHANIC_TEMPLATES } from '@/lib/utils/rules/mechanic-templates';
import { parseRules } from '@/lib/utils/rules/schema';

const courage = MECHANIC_TEMPLATES[0].build('Courage');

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
        expect(CustomMechanicSchema.safeParse(t.build('Name')).success).toBe(
            true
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

    it('names the module that already gives an extra turn', () => {
        expect(mechanicConflicts(rules([named('a')], 'homm'))).toEqual([
            { code: 'extraTurnTwice', mechanicIds: ['a'], module: 'morale' },
        ]);
    });

    it('marks an effect of a module that is off, nested too', () => {
        const effects = [
            {
                kind: 'check',
                dice: '1d20',
                atLeast: 10,
                success: [{ kind: 'changeMorale', delta: 1 }],
            },
        ] as unknown as CustomMechanic['ability']['effects'];

        const list = [named('a', { ability: { ...courage.ability, effects } })];

        expect(mechanicConflicts(rules(list))).toEqual([
            { code: 'effectOff', mechanicIds: ['a'] },
        ]);
        expect(mechanicConflicts(rules(list, 'homm'))).toEqual([]);
    });
});

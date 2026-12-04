import { type FlagDefinition, flagSeg } from './flag-kit';

export const DAMAGE_FLAG_ROWS: {
    damageReduction: FlagDefinition<'damageReduction'>;
    damageThreshold: FlagDefinition<'damageThreshold'>;
    ignoreResistance: FlagDefinition<'ignoreResistance'>;
} = {
    damageReduction: {
        fields: [
            { name: 'amount', input: 'text' },
            { name: 'damageTypes', input: 'strings', optional: true },
            {
                name: 'perTurn',
                input: 'select',
                optional: true,
                options: [{ value: '1' }],
            },
        ],
        defaults: { amount: 3 },
        describe: (e) => [
            flagSeg('damageReduction', {
                amount: e.amount,
                hasTypes: e.damageTypes ? 'yes' : 'no',
                types: e.damageTypes?.join(', ') ?? '',
                perTurn: e.perTurn ? 'yes' : 'no',
            }),
        ],
    },
    damageThreshold: {
        fields: [{ name: 'value', input: 'number' }],
        defaults: { value: 10 },
        describe: (e) => [flagSeg('damageThreshold', { value: e.value })],
    },
    ignoreResistance: {
        fields: [{ name: 'damageTypes', input: 'strings', optional: true }],
        defaults: {},
        describe: (e) => [
            flagSeg('ignoreResistance', {
                hasTypes: e.damageTypes ? 'yes' : 'no',
                types: e.damageTypes?.join(', ') ?? '',
            }),
        ],
    },
};

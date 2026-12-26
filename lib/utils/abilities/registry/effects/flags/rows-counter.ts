import { type FlagDefinition, flagSeg, plain } from './kit';

export const COUNTER_FLAG_ROWS: {
    noRetaliation: FlagDefinition<'noRetaliation'>;
    unlimitedRetaliation: FlagDefinition<'unlimitedRetaliation'>;
    extraRetaliations: FlagDefinition<'extraRetaliations'>;
} = {
    noRetaliation: plain('noRetaliation'),
    unlimitedRetaliation: plain('unlimitedRetaliation'),
    extraRetaliations: {
        fields: [{ name: 'count', input: 'number' }],
        defaults: { count: 1 },
        describe: (e) => [flagSeg('extraRetaliations', { count: e.count })],
    },
};

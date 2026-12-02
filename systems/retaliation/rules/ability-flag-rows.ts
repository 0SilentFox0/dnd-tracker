import { flagSeg, plain, type SystemFlagRows } from '@/lib/utils/battle/kit';

export const RETALIATION_FLAG_ROWS: SystemFlagRows<
    'noRetaliation' | 'unlimitedRetaliation' | 'extraRetaliations'
> = {
    noRetaliation: plain('noRetaliation'),
    unlimitedRetaliation: plain('unlimitedRetaliation'),
    extraRetaliations: {
        fields: [{ name: 'count', input: 'number' }],
        defaults: { count: 1 },
        describe: (e) => [flagSeg('extraRetaliations', { count: e.count })],
    },
};

import { DURATION_FIELD, TARGET_FIELD } from '../fields';
import { applyRaiseDead, applySummon, describeRaiseDead, describeSummon } from './summon';
import type { EffectRows } from './types';

export const SUMMON_EFFECT_ROWS: EffectRows<
    'summon' | 'raiseDead'
> = {
    summon: {
        kind: 'summon',
        static: false,
        fields: [
            { name: 'unitId', input: 'unit', optional: true },
            {
                name: 'at',
                input: 'select',
                options: [{ value: 'target' }],
                optional: true,
            },
            { name: 'group', input: 'text', optional: true },
            { name: 'tier', input: 'number', optional: true },
            { name: 'count', input: 'number', optional: true },
            DURATION_FIELD,
            { name: 'startCondition', input: 'text', optional: true },
            { name: 'endsWithCaster', input: 'toggle', optional: true },
            { name: 'scaling.hp', input: 'text', optional: true },
            { name: 'scaling.ac', input: 'text', optional: true },
            { name: 'scaling.attackBonus', input: 'text', optional: true },
            { name: 'scaling.damage', input: 'text', optional: true },
            { name: 'scaling.attacks', input: 'text', optional: true },
        ],
        describe: describeSummon,
        apply: applySummon,
    },
    raiseDead: {
        kind: 'raiseDead',
        static: false,
        fields: [{ name: 'hpPercent', input: 'number' }, TARGET_FIELD],
        describe: describeRaiseDead,
        apply: applyRaiseDead,
    },
};

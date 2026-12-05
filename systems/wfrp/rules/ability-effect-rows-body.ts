import { apply, num, type Of, options } from './ability-effect-row-kit';

import { seg, type Segment } from '@/lib/utils/battle/kit';

export const crit = {
    kind: 'wfrpCrit',
    row: {
        kind: 'wfrpCrit',
        static: false,
        pickable: false,
        fields: [
            { name: 'op', input: 'select', options: options(['heal', 'stabilise']) },
            num('count', true),
            num('perSl', true),
            num('rounds', true),
        ],
        describe: (e: Of<'wfrpCrit'>): Segment[] => [
            seg('summary.effects.wfrpCrit', {
                op: e.op,
                count: e.count ?? 1,
                hasPerSl: e.perSl ? 'yes' : 'no',
                perSl: e.perSl ?? 0,
            }),
        ],
        apply,
    },
    defaults: { op: 'heal', count: 1 },
} as const;

export const corruption = {
    kind: 'wfrpCorruption',
    row: {
        kind: 'wfrpCorruption',
        static: false,
        pickable: false,
        fields: [
            num('delta'),
            num('perSl', true),
            { name: 'test', input: 'text', optional: true },
            { name: 'onFumble', input: 'text', optional: true },
        ],
        describe: (e: Of<'wfrpCorruption'>): Segment[] => [
            seg('summary.effects.wfrpCorruption', {
                delta: e.delta,
                hasPerSl: e.perSl ? 'yes' : 'no',
                perSl: e.perSl ?? 0,
            }),
        ],
        apply,
    },
    defaults: { delta: 1 },
} as const;

export const ailment = {
    kind: 'wfrpAilment',
    row: {
        kind: 'wfrpAilment',
        static: false,
        pickable: false,
        fields: [
            { name: 'ailment', input: 'select', options: options(['festering', 'disease']) },
            { name: 'op', input: 'select', options: options(['inflict', 'cure']) },
            { name: 'label', input: 'text', optional: true },
            { name: 'when', input: 'select', optional: true, options: options(['wounded']) },
            { name: 'test', input: 'text', optional: true },
            num('count', true),
            num('perSl', true),
            { name: 'casterCost', input: 'text', optional: true },
        ],
        describe: (e: Of<'wfrpAilment'>): Segment[] => [
            seg('summary.effects.wfrpAilment', {
                ailment: e.ailment,
                op: e.op,
                wounded: e.when ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { ailment: 'disease', op: 'inflict' },
} as const;

export const armourWear = {
    kind: 'wfrpArmourWear',
    row: {
        kind: 'wfrpArmourWear',
        static: false,
        pickable: false,
        fields: [
            num('amount'),
            { name: 'material', input: 'select', optional: true, options: options(['soft']) },
            { name: 'location', input: 'select', options: options(['random']) },
        ],
        describe: (e: Of<'wfrpArmourWear'>): Segment[] => [
            seg('summary.effects.wfrpArmourWear', {
                amount: e.amount,
                soft: e.material ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { amount: 1, material: 'soft', location: 'random' },
} as const;

export const onCritTaken = {
    kind: 'wfrpOnCritTaken',
    row: {
        kind: 'wfrpOnCritTaken',
        static: true,
        pickable: false,
        fields: [
            { name: 'test', input: 'text' },
            { name: 'difficulty', input: 'text', optional: true },
            { name: 'onFail', input: 'text' },
        ],
        describe: (e: Of<'wfrpOnCritTaken'>): Segment[] => [
            seg('summary.effects.wfrpOnCritTaken', {
                test: e.test,
                difficulty: e.difficulty ?? 'average',
            }),
        ],
        apply,
    },
    defaults: { test: 'endurance', onFail: [{ condition: 'prone' }] },
} as const;

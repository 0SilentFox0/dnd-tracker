import { apply, castNum, type Of, options } from './ability-effect-row-kit';

import { castLabel, seg, type Segment } from '@/lib/utils/battle/kit';

export const noFortune = {
    kind: 'wfrpNoFortune',
    row: {
        kind: 'wfrpNoFortune',
        static: true,
        pickable: false,
        fields: [],
        describe: (): Segment[] => [seg('summary.effects.wfrpNoFortune')],
        apply,
    },
    defaults: {},
} as const;

export const ignoreConditionMods = {
    kind: 'wfrpIgnoreConditionMods',
    row: {
        kind: 'wfrpIgnoreConditionMods',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'scope',
                input: 'select',
                options: options(['all', 'mental']),
            },
        ],
        describe: (e: Of<'wfrpIgnoreConditionMods'>): Segment[] => [
            seg('summary.effects.wfrpIgnoreConditionMods', { scope: e.scope }),
        ],
        apply,
    },
    defaults: { scope: 'mental' },
} as const;

export const advantageDrain = {
    kind: 'wfrpAdvantageDrain',
    row: {
        kind: 'wfrpAdvantageDrain',
        static: true,
        pickable: false,
        fields: [castNum('rangeFt')],
        describe: (e: Of<'wfrpAdvantageDrain'>): Segment[] => [
            seg('summary.effects.wfrpAdvantageDrain', {
                range: castLabel(e.rangeFt),
            }),
        ],
        apply,
    },
    defaults: { rangeFt: 30 },
} as const;

export const reroll = {
    kind: 'wfrpReroll',
    row: {
        kind: 'wfrpReroll',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'on',
                input: 'select',
                options: options(['failedTest', 'critInflicted']),
            },
            {
                name: 'mode',
                input: 'select',
                options: options(['reroll', 'keepBetter']),
            },
        ],
        describe: (e: Of<'wfrpReroll'>): Segment[] => [
            seg('summary.effects.wfrpReroll', { on: e.on }),
        ],
        apply,
    },
    defaults: { on: 'failedTest', mode: 'reroll' },
} as const;

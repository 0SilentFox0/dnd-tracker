import { WFRP_SITUATIONS } from './percentile/test-groups';
import { apply, castNum, num, type Of, options } from './ability-effect-row-kit';

import { castLabel, seg, type Segment } from '@/lib/utils/battle/kit';

export const testMod = {
    kind: 'wfrpTestMod',
    row: {
        kind: 'wfrpTestMod',
        static: true,
        fields: [
            { name: 'test', input: 'text' },
            castNum('sl', true),
            {
                name: 'advantage',
                input: 'select',
                optional: true,
                options: options(['advantage', 'disadvantage']),
            },
            num('difficultyStep', true),
            {
                name: 'target',
                input: 'select',
                optional: true,
                options: options(['self', 'allAllies', 'allEnemies']),
            },
            castNum('rangeFt', true),
            { name: 'unitsSl', input: 'toggle', optional: true },
            {
                name: 'when',
                input: 'select',
                optional: true,
                options: options(WFRP_SITUATIONS),
            },
        ],
        describe: (e: Of<'wfrpTestMod'>): Segment[] => [
            seg('summary.effects.wfrpTestMod', {
                test: e.test,
                hasSl: e.sl ? 'yes' : 'no',
                sl: e.sl === undefined ? 0 : castLabel(e.sl),
                mode: e.advantage ?? 'none',
                hasStep: e.difficultyStep ? 'yes' : 'no',
                step: e.difficultyStep ?? 0,
                who: e.target ?? 'self',
                hasRange: e.rangeFt ? 'yes' : 'no',
                range: e.rangeFt === undefined ? 0 : castLabel(e.rangeFt),
                unitsSl: e.unitsSl ? 'yes' : 'no',
                hasWhen: e.when ? 'yes' : 'no',
                when: e.when
                    ? seg(`summary.effects.wfrpSituations.${e.when}`)
                    : '',
            }),
        ],
        apply,
    },
    defaults: { test: 'cool', sl: 1 },
} as const;

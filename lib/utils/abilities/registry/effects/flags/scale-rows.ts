import { type FlagDefinition, flagSeg } from './kit';

import { scaleSegment } from '@/lib/utils/abilities/registry/labels';

export const SCALE_FLAG_ROWS: {
    [K in 'scaleFloor' | 'scaleIgnore' | 'scaleChance']: FlagDefinition<K>;
} = {
    scaleFloor: {
        fields: [
            { name: 'scale', input: 'scale' },
            { name: 'value', input: 'number' },
        ],
        defaults: { scale: 'fatigue', value: 0 },
        describe: (e) => [
            flagSeg('scaleFloor', {
                scale: scaleSegment(e.scale),
                value: e.value,
            }),
        ],
    },
    scaleIgnore: {
        fields: [{ name: 'scale', input: 'scale' }],
        defaults: { scale: 'fatigue' },
        describe: (e) => [
            flagSeg('scaleIgnore', { scale: scaleSegment(e.scale) }),
        ],
    },
    scaleChance: {
        fields: [
            { name: 'scale', input: 'scale' },
            { name: 'percent', input: 'number' },
        ],
        defaults: { scale: 'fatigue', percent: 10 },
        describe: (e) => [
            flagSeg('scaleChance', {
                scale: scaleSegment(e.scale),
                percent: e.percent,
            }),
        ],
    },
};

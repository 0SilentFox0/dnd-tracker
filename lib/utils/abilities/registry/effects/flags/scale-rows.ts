import { type FlagDefinition, flagSeg } from './kit';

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
            flagSeg('scaleFloor', { scale: e.scale, value: e.value }),
        ],
    },
    scaleIgnore: {
        fields: [{ name: 'scale', input: 'scale' }],
        defaults: { scale: 'fatigue' },
        describe: (e) => [flagSeg('scaleIgnore', { scale: e.scale })],
    },
    scaleChance: {
        fields: [
            { name: 'scale', input: 'scale' },
            { name: 'percent', input: 'number' },
        ],
        defaults: { scale: 'fatigue', percent: 10 },
        describe: (e) => [
            flagSeg('scaleChance', { scale: e.scale, percent: e.percent }),
        ],
    },
};

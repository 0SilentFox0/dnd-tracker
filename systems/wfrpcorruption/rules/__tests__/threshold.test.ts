import { describe, expect, it } from 'vitest';

import { corruptionThreshold } from '../threshold';

import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';

const withEffect = (key: 't' | 'wp', amount: number) => ({
    ...DEFAULT_CHARACTERISTICS,
    corruption: {
        points: 0,
        mutations: [
            {
                id: 'm',
                at: '2026-01-01T00:00:00.000Z',
                kind: 'mental' as const,
                roll: 1,
                text: 'x',
                effects: [{ type: 'characteristic' as const, key, amount }],
            },
        ],
    },
});

describe('corruptionThreshold', () => {
    it('is TB + WPB', () => {
        expect(corruptionThreshold(DEFAULT_CHARACTERISTICS)).toBe(6);
        expect(corruptionThreshold(foldCharacteristics(withEffect('t', -10)))).toBe(5);
        expect(corruptionThreshold(foldCharacteristics(withEffect('wp', 10)))).toBe(7);
    });
});

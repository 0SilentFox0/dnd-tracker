import { describe, expect, it } from 'vitest';

import {
    ambientLevelOf,
    ART_AMBIENT_THRESHOLDS,
    artLightsToMapLights,
} from '../dynamic-light';

describe('ambientLevelOf', () => {
    it.each([
        [0, undefined],
        [0.15, undefined],
        [0.1500001, 'dim'],
        [0.66, 'dim'],
        [0.6600001, 'darkness'],
        [1, 'darkness'],
    ])('darkness %s maps to %s', (darkness, level) => {
        expect(ambientLevelOf(darkness)).toBe(level);
    });

    it('exposes the thresholds', () => {
        expect(ART_AMBIENT_THRESHOLDS).toEqual({ darkness: 0.66, dim: 0.15 });
    });
});

describe('artLightsToMapLights', () => {
    it('drops the id and adds a zero flicker', () => {
        expect(
            artLightsToMapLights([
                { id: 'a', x: 1, y: 2, radius: 3, color: '#ffffff', intensity: 0.5 },
            ])
        ).toEqual([{ x: 1, y: 2, radius: 3, color: '#ffffff', intensity: 0.5, flicker: 0 }]);
    });

    it('returns an empty list for no lights', () => {
        expect(artLightsToMapLights([])).toEqual([]);
    });
});

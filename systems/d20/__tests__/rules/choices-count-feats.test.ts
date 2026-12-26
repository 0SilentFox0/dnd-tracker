import { describe, expect, it } from 'vitest';

import { countFeats } from '@/systems/d20/rules/choices/walk';

describe('countFeats', () => {
    it('counts the origin feat the background gives, so the pickers do not offer it again', () => {
        const state = {
            backgroundId: 'bg',
            raceChoices: {},
            feats: [],
            classes: [],
        };

        const counts = countFeats([], state, true, {
            backgroundsById: { bg: { originFeatId: 'alert' } as never },
        });

        expect(counts.get('alert')).toBe(1);
    });
});

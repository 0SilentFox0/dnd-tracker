import { describe, expect, it } from 'vitest';

import type { Outcome, SpellCastState } from '../state';

import { affectedIds } from '@/lib/utils/battle/spell/cast/steps/cast-test';

const outcome = (over: Partial<Outcome>): Outcome => ({
    skip: false,
    factor: 1,
    raceMultiplier: 1,
    ...over,
});

describe('affectedIds', () => {
    it('leaves out skipped targets and those that passed a tested resolution', () => {
        const state = {
            outcomes: new Map([
                ['failed', outcome({})],
                ['skipped', outcome({ skip: true })],
                ['half', outcome({ factor: 0.5, resisted: true })],
            ]),
        } as unknown as SpellCastState;

        expect(affectedIds(state)).toEqual(['failed']);
    });
});

import { describe, expect, it } from 'vitest';

import {
    setLimit,
    setRestLimit,
    setStackField,
} from '@/lib/utils/abilities/editor-limits';
import type { Ability } from '@/lib/utils/abilities/schema';

const ability = (patch: Partial<Ability> = {}): Ability => ({
    id: 'a',
    name: 'A',
    trigger: { event: 'action' },
    effects: [],
    ...patch,
});

describe('setLimit', () => {
    it('writes a limit and drops the block with the last one', () => {
        const one = setLimit(ability(), 'perBattle', 2);

        expect(one).toEqual(ability({ limits: { perBattle: 2 } }));

        const cleared = setLimit(one, 'perBattle', undefined);

        expect('limits' in cleared).toBe(false);
    });

    it('a module flag and the limit it replaces push each other out', () => {
        const paid = ability({ limits: { perRound: 1, legendaryCost: 2 } });

        const flagged = setLimit(paid, 'lair', true);

        expect(flagged.limits).toEqual({ perRound: 1, lair: true });
        expect(setLimit(flagged, 'legendaryCost', 3).limits).toEqual({
            perRound: 1,
            legendaryCost: 3,
        });
        expect(setLimit(flagged, 'lair', undefined).limits).toEqual({
            perRound: 1,
        });
    });
});

describe('setRestLimit', () => {
    it('fills the missing half with its default', () => {
        expect(setRestLimit(ability(), { rest: 'short' }).limits).toEqual({
            perRest: { rest: 'short', uses: 1 },
        });
        expect(setRestLimit(ability(), { uses: 3 }).limits).toEqual({
            perRest: { rest: 'long', uses: 3 },
        });
    });

    it('keeps the other half and clears with either', () => {
        const limited = ability({
            limits: { perRest: { rest: 'short', uses: 2 } },
        });

        expect(setRestLimit(limited, { uses: 4 }).limits?.perRest).toEqual({
            rest: 'short',
            uses: 4,
        });
        expect(setRestLimit(limited, { uses: undefined })).toEqual(ability());
        expect(setRestLimit(limited, { rest: undefined })).toEqual(ability());
    });
});

describe('setStackField', () => {
    it('drops cleared values, and the stack cap together with stacking', () => {
        const stacked = ability({ stackable: true, maxStacks: 3 });

        expect(setStackField(ability(), 'maxTargets', 2)).toEqual(
            ability({ maxTargets: 2 })
        );
        expect(setStackField(stacked, 'maxStacks', undefined)).toEqual(
            ability({ stackable: true })
        );
        expect(setStackField(stacked, 'stackable', false)).toEqual(ability());
    });
});

import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/flat';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const owner = makeParticipant({ id: 'o', hp: 10, maxHp: 20 });

describe('formula dice', () => {
    it('resolveAmount rolls dice through rng', () => {
        expect(
            resolveAmount(
                { formula: '1d4+2' },
                { owner, rng: seq(0.99), rules: DEFAULT_RULES }
            )
        ).toBe(6);
    });

    it('resolveFlat uses the average', () => {
        expect(resolveFlat({ formula: '1d4' }, owner)).toBe(2);
    });

    it('keeps old formulas unchanged', () => {
        const input = { owner, rng: seq(0), rules: DEFAULT_RULES };

        expect(
            resolveAmount({ formula: '3 * floor(lost_hp_percent / 10)' }, input)
        ).toBe(15);
        expect(
            resolveFlat({ formula: '3 * floor(lost_hp_percent / 10)' }, owner)
        ).toBe(15);
    });
});

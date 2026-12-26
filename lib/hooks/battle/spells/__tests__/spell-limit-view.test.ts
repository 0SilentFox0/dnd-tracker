import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    recordSpellUse,
    spellLimitBlock,
    spellLimitLine,
} from '@/lib/utils/battle/spell/source/limits';
import type { SpellLimits } from '@/lib/utils/spells/model/schema';

const limitLine = (
    caster: ReturnType<typeof makeParticipant>,
    limits: SpellLimits | undefined,
    round = 1
) => {
    const block = spellLimitBlock(caster, 's', limits, round);

    return block ? spellLimitLine(block) : null;
};

describe('spell book limit line', () => {
    it('is null for a spell without limits', () => {
        expect(limitLine(makeParticipant({ id: 'c' }), undefined)).toBeNull();
    });

    it.each([
        [{ recharge: 5 as const }, 'recharge', { min: 5 }],
        [{ perTurn: 1 }, 'untilTurn', undefined],
        [{ perBattle: 1 }, 'exhausted', undefined],
        [{ cooldownRounds: 1 }, 'cooldown', { rounds: 1 }],
    ])('maps %j to %s', (limits, reason, params) => {
        const used = recordSpellUse(
            makeParticipant({ id: 'c' }),
            's',
            limits,
            1,
            'S'
        );

        const line = limitLine(used, limits, 2);

        expect(line).toMatchObject({
            message: `battleWizards.spell.book.limit.${reason}`,
        });

        if (params) expect(line).toMatchObject({ params });
    });
});

import { describe, expect, it } from 'vitest';

import { applyWfrpConditionTo } from '../apply';
import { wfrpBlindedTurnEnd } from '../blinded';
import { conditionLevel } from '../levels';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { dynamicTextRef } from '@/lib/utils/battle/kit';
import type { TurnSubjectCtx } from '@/lib/utils/rules/systems/types';

describe('Blinded levels (p185)', () => {
    const blind = applyWfrpConditionTo(makeParticipant({ id: 'a' }), {
        key: 'blinded',
        levels: 3,
        round: 1,
        sourceName: dynamicTextRef('x'),
    }).participant;

    it('stacks', () => {
        expect(conditionLevel(blind, 'blinded')).toBe(3);
    });

    it('loses one level at the end of the bearer turn', () => {
        const r = wfrpBlindedTurnEnd({ participants: [blind], id: 'a' } as unknown as TurnSubjectCtx);

        expect(conditionLevel(r.participants[0], 'blinded')).toBe(2);
    });
});

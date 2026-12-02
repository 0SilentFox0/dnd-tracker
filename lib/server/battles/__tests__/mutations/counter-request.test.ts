import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { counterRequest } from '@/lib/server/battles/mutations/counter-window/deps';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { CounterOffer } from '@/lib/utils/battle/counter/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const reactor = () => {
    const p = makeParticipant({ id: 'r' });

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            spellSlots: { '1': { max: 1, current: 1 } },
        },
    };
};

const offer = {
    reactorId: 'r',
    spellId: 'shield',
    slotLevels: [1],
} as CounterOffer;

const args = (rules: typeof DEFAULT_RULES) => ({
    offer,
    reactor: reactor(),
    actorId: 'a',
    slotLevelChoice: undefined,
    rules,
});

describe('counterRequest slot key', () => {
    it('resolves the slot through the base resource', () => {
        expect(counterRequest(args(DEFAULT_RULES))).toMatchObject({
            slotKey: '1',
        });
    });

    it('a base without a slot resource rejects with SLOT_MISSING', () => {
        expect(() => counterRequest(args(WFRP_RULES))).toThrow(
            API_ERRORS.SLOT_MISSING
        );
    });
});

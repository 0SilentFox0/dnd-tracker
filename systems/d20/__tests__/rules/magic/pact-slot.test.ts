import { describe, expect, it } from 'vitest';

import { pactSlot } from '@/systems/d20/rules/magic/pact-slot';
import type { BattleParticipant } from '@/types/battle';

const withSlots = (
    spellSlots: Record<string, { max: number; current: number; level?: number }>
) => ({ spellcasting: { spellSlots } }) as unknown as BattleParticipant;

describe('pact slot', () => {
    it('reads pact slot', () => {
        expect(
            pactSlot(withSlots({ pact: { level: 3, max: 2, current: 1 } }))
        ).toEqual({ level: 3, max: 2, current: 1 });
        expect(pactSlot(withSlots({}))).toBeNull();
    });
});

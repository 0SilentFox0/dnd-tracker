import { PACT_KEY } from '@/systems/d20/constants/slots';
import type { BattleParticipant } from '@/types/battle';

export function pactSlot(
    p: BattleParticipant
): { level: number; max: number; current: number } | null {
    const pact = p.spellcasting?.spellSlots?.[PACT_KEY];

    return pact
        ? { level: pact.level ?? 1, max: pact.max, current: pact.current }
        : null;
}

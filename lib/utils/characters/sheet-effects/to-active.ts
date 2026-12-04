import type { SheetEffectEntry } from './schema';

import { MAX_DURATION_ROUNDS, ROUNDS_PER_MINUTE } from '@/lib/constants/duration';
import type { ActiveEffect } from '@/types/battle';

export function sheetActiveEffects(
    entries: SheetEffectEntry[],
    gameMinutes: number,
    round: number
): ActiveEffect[] {
    return entries
        .filter((e) => e.expiresAt > gameMinutes)
        .map((e) => ({
            id: `sheet:${e.spellId}`,
            name: e.name,
            type: 'buff' as const,
            duration: Math.min(
                (e.expiresAt - gameMinutes) * ROUNDS_PER_MINUTE,
                MAX_DURATION_ROUNDS
            ),
            appliedAt: { round, timestamp: new Date() },
            effects: [],
            abilityKey: `sheet:${e.spellId}`,
            ...(e.modifiers && { abilityEffects: e.modifiers }),
            source: {
                participantId: '',
                name: e.casterName,
                abilityName: e.name,
            },
        }));
}

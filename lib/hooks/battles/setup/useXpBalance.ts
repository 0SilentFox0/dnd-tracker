'use client';

import { useMemo } from 'react';

import {
    type SetupBalanceParticipant,
    type SetupBalanceStats,
    setupXpBudget,
} from '@/lib/utils/battle/balance/setup';
import type { EncounterBudget } from '@/lib/utils/battle/balance/xp-budget';

export function useXpBalance(
    participants: SetupBalanceParticipant[],
    stats: SetupBalanceStats | null | undefined,
    budget: EncounterBudget | undefined
) {
    return useMemo(
        () =>
            budget && stats
                ? setupXpBudget(participants, stats, budget)
                : null,
        [participants, stats, budget]
    );
}

'use client';

import { useCallback, useState } from 'react';

import { useBattleBalance } from '../useBattleSetupQueries';
import type { AllyParticipants } from './useBattleParticipants';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import {
    resolveDifficulty,
} from '@/lib/utils/battle/balance/xp-budget';
import type { EncounterBudget } from '@/lib/utils/rules/systems/types';
import { trimStarts } from '@/lib/utils/battle/placement';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { SuggestedEnemy } from '@/types/battle-setup';

interface UseBalanceSuggestionsParams {
    campaignId: string;
    participants: BattlePreparationParticipant[];
    allies: { value: AllyParticipants; exists: boolean };
    setParticipants: React.Dispatch<
        React.SetStateAction<BattlePreparationParticipant[]>
    >;
    budget: EncounterBudget | undefined;
}

export function useBalanceSuggestions({
    participants,
    campaignId,
    allies,
    setParticipants,
    budget,
}: UseBalanceSuggestionsParams) {
    const balance = useBattleBalance(campaignId);

    const { mutate: requestBalance } = balance;

    const [suggestedEnemies, setSuggestedEnemies] = useState<SuggestedEnemy[]>(
        []
    );

    const [suggestDone, setSuggestDone] = useState(false);

    const [balanceRace, setBalanceRace] = useState('');

    const [picked, setPicked] = useState<string | null>(null);

    const difficulty = budget && resolveDifficulty(budget, picked);

    const suggestEnemies = useCallback(() => {
        if (!allies.exists) return;

        setSuggestedEnemies([]);
        setSuggestDone(false);
        requestBalance(
            {
                allyParticipants: allies.value,
                suggest: true,
                raceId: balanceRace || undefined,
                ...(difficulty && { xpDifficulty: difficulty }),
            },
            {
                onSuccess: (data) => {
                    setSuggestedEnemies(
                        (data.suggestedEnemies ?? []) as SuggestedEnemy[]
                    );
                    setSuggestDone(true);
                },
            }
        );
    }, [requestBalance, allies, balanceRace, difficulty]);

    const applySuggestedEnemies = useCallback(() => {
        const allies = participants.filter(
            (p) => p.side === ParticipantSide.ALLY
        );

        const newEnemies = suggestedEnemies.map((s) => {
            const prev = participants.find(
                (p) =>
                    p.side === ParticipantSide.ENEMY && p.id === s.unitId
            );

            const reserved = Math.min(prev?.reserved ?? 0, s.quantity);

            return trimStarts({
                id: s.unitId,
                type: ParticipantSourceType.UNIT,
                side: ParticipantSide.ENEMY,
                quantity: s.quantity,
                ...(reserved > 0 && { reserved }),
                ...(prev?.starts && { starts: prev.starts }),
            });
        });

        setParticipants([...allies, ...newEnemies]);
        setSuggestedEnemies([]);
    }, [participants, suggestedEnemies, setParticipants]);

    return {
        isLoading: balance.isPending,
        suggested: suggestedEnemies,
        done: suggestDone,
        race: balanceRace,
        xp:
            budget && difficulty
                ? { difficulties: budget.difficulties, difficulty }
                : null,
        actions: {
            setRace: setBalanceRace,
            suggest: suggestEnemies,
            apply: applySuggestedEnemies,
            setDifficulty: setPicked,
        },
    };
}

export type BalanceSuggestions = ReturnType<typeof useBalanceSuggestions>;

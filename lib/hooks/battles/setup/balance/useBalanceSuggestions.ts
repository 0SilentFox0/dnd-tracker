'use client';

import { useCallback, useState } from 'react';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import type { AllyParticipants } from '@/lib/hooks/battles/setup/useBattleParticipants';
import { useBattleBalance } from '@/lib/hooks/battles/useBattleSetupQueries';
import { resolveDifficulty } from '@/lib/utils/battle/balance/xp-budget';
import { trimStarts } from '@/lib/utils/battle/placement';
import type { EncounterBudget } from '@/lib/utils/rules/systems/types';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { SuggestedEnemy } from '@/types/battle/setup';

interface UseBalanceSuggestionsParams {
    campaignId: string;
    participants: BattlePreparationParticipant[];
    allies: { value: AllyParticipants; exists: boolean };
    setParticipants: React.Dispatch<
        React.SetStateAction<BattlePreparationParticipant[]>
    >;
    budget: EncounterBudget | undefined;
}

const NONE: SuggestedEnemy[] = [];

export function useBalanceSuggestions({
    participants,
    campaignId,
    allies,
    setParticipants,
    budget,
}: UseBalanceSuggestionsParams) {
    const balance = useBattleBalance(campaignId);

    const { mutate: requestBalance } = balance;

    const [answer, setAnswer] = useState<{
        roster: string;
        enemies: SuggestedEnemy[];
    } | null>(null);

    const roster = JSON.stringify(allies.value);

    const current = answer?.roster === roster ? answer : null;

    const suggestedEnemies = current?.enemies ?? NONE;

    const [balanceRace, setBalanceRace] = useState('');

    const [picked, setPicked] = useState<string | null>(null);

    const difficulty = budget && resolveDifficulty(budget, picked);

    const suggestEnemies = useCallback(() => {
        if (!allies.exists) return;

        setAnswer(null);
        requestBalance(
            {
                allyParticipants: allies.value,
                suggest: true,
                raceId: balanceRace || undefined,
                ...(difficulty && { xpDifficulty: difficulty }),
            },
            {
                onSuccess: (data) =>
                    setAnswer({
                        roster,
                        enemies: (data.suggestedEnemies ??
                            []) as SuggestedEnemy[],
                    }),
            }
        );
    }, [requestBalance, allies, roster, balanceRace, difficulty]);

    const applySuggestedEnemies = useCallback(() => {
        const allies = participants.filter(
            (p) => p.side === ParticipantSide.ALLY
        );

        const newEnemies = suggestedEnemies.map((s) => {
            const prev = participants.find(
                (p) => p.side === ParticipantSide.ENEMY && p.id === s.unitId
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
        setAnswer((a) => a && { ...a, enemies: [] });
    }, [participants, suggestedEnemies, setParticipants]);

    return {
        isLoading: balance.isPending,
        suggested: suggestedEnemies,
        done: !!current,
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

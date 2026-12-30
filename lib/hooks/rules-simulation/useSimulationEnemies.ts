'use client';

import type { Dispatch, SetStateAction } from 'react';

import { BattleStatus } from '@/lib/constants/battle';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { useBattleBriefs } from '@/lib/hooks/battles';
import { useUnitsCompact } from '@/lib/hooks/units';
import type { SimulationRequest } from '@/lib/schemas/campaign/rules-simulation';
import { clamp } from '@/lib/utils/common/clamp';

export type EnemySource = SimulationRequest['enemies']['from'];

type Pick = { unitId: string; quantity: number };

export interface EnemyChoice {
    source: EnemySource;
    battleId: string;
    picks: Pick[];
}

/** Held above the dialog, so the choice outlives it */
export interface EnemyChoiceState {
    value: EnemyChoice;
    set: Dispatch<SetStateAction<EnemyChoice>>;
}

/** The enemies the DM asks for; the lists are read only for a manual choice */
export function useSimulationEnemies(
    campaignId: string,
    { value, set }: EnemyChoiceState
) {
    const { source, battleId } = value;

    const battles = useBattleBriefs(campaignId, {
        enabled: source === 'battle',
    });

    const units = useUnitsCompact(campaignId, { enabled: source === 'list' });

    const prepared =
        battles.data?.filter((b) => b.status === BattleStatus.PREPARED) ?? [];

    const nameOf = new Map(units.data?.map((u) => [u.id, u.name]));

    // a creature or a battle may be gone since it was chosen
    const picks = units.data
        ? value.picks.filter((p) => nameOf.has(p.unitId))
        : value.picks;

    const gone = !!battles.data && !prepared.some((b) => b.id === battleId);

    const pending = battles.isLoading || units.isLoading;

    const total = picks.reduce((sum, p) => sum + p.quantity, 0);

    const selection: SimulationRequest['enemies'] | null = pending
        ? null
        : source === 'auto'
          ? { from: 'auto' }
          : source === 'battle'
            ? battleId && !gone
                ? { from: 'battle', battleId }
                : null
            : total > 0 && total <= SIM_LIMITS.enemies
              ? { from: 'list', units: picks }
              : null;

    const setPicks = (next: (prev: Pick[]) => Pick[]) =>
        set((prev) => ({ ...prev, picks: next(prev.picks) }));

    return {
        pending,
        source,
        setSource: (source: EnemySource) =>
            set((prev) => ({ ...prev, source })),
        battleId: gone ? '' : battleId,
        setBattleId: (battleId: string) =>
            set((prev) => ({ ...prev, battleId })),
        battles: prepared,
        units: units.data ?? [],
        picks: picks.map((p) => ({ ...p, name: nameOf.get(p.unitId) ?? '' })),
        total,
        add: (unitId: string) =>
            setPicks((prev) =>
                prev.some((p) => p.unitId === unitId)
                    ? prev
                    : [...prev, { unitId, quantity: 1 }]
            ),
        setQuantity: (unitId: string, quantity: number) =>
            setPicks((prev) =>
                prev.map((p) =>
                    p.unitId === unitId
                        ? {
                              unitId,
                              quantity: clamp(quantity, 1, SIM_LIMITS.enemies),
                          }
                        : p
                )
            ),
        remove: (unitId: string) =>
            setPicks((prev) => prev.filter((p) => p.unitId !== unitId)),
        selection,
    };
}

export type SimulationEnemies = ReturnType<typeof useSimulationEnemies>;

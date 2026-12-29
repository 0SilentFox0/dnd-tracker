'use client';

import { useState } from 'react';

import { BattleStatus } from '@/lib/constants/battle';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { useBattleBriefs } from '@/lib/hooks/battles';
import { useUnitsCompact } from '@/lib/hooks/units';
import type { SimulationRequest } from '@/lib/schemas/campaign/rules-simulation';
import { clamp } from '@/lib/utils/common/clamp';

export type EnemySource = SimulationRequest['enemies']['from'];

/** The enemies the DM asks for; the lists are read only while the picker is open */
export function useSimulationEnemies(campaignId: string, open: boolean) {
    const [source, setSource] = useState<EnemySource>('auto');

    const [battleId, setBattleId] = useState('');

    const [picks, setPicks] = useState<{ unitId: string; quantity: number }[]>(
        []
    );

    const battles = useBattleBriefs(campaignId, {
        enabled: open && source === 'battle',
    });

    const units = useUnitsCompact(campaignId, {
        enabled: open && source === 'list',
    });

    const nameOf = new Map(units.data?.map((u) => [u.id, u.name]));

    const total = picks.reduce((sum, p) => sum + p.quantity, 0);

    const selection: SimulationRequest['enemies'] | null =
        source === 'auto'
            ? { from: 'auto' }
            : source === 'battle'
              ? battleId
                  ? { from: 'battle', battleId }
                  : null
              : total > 0 && total <= SIM_LIMITS.enemies
                ? { from: 'list', units: picks }
                : null;

    return {
        source,
        setSource,
        battleId,
        setBattleId,
        battles:
            battles.data?.filter((b) => b.status === BattleStatus.PREPARED) ??
            [],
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

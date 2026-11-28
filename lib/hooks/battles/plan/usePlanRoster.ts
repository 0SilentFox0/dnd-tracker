import { useBattle } from '../useBattles';
import { useSetupRoster } from '../useBattleSetupQueries';

import {
    BattleStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { isReserved, isReservedSlot } from '@/lib/utils/battle/participant/reserve';
import { slotRef } from '@/lib/utils/battle/plan/bind';
import { originalSide } from '@/lib/utils/battle/turn/original-side';

export interface PlanRosterEntry {
    ref: string;
    name: string;
    side: ParticipantSide;
    reserve: boolean;
}

export interface PlanRoster {
    entries: PlanRosterEntry[];
    reserve: PlanRosterEntry[];
    nameOf: (ref: string) => string;
    isPrepared: boolean;
    map: { cols: number; rows: number } | null;
}

export function usePlanRoster(
    campaignId: string,
    battleId: string,
    opts?: { loadNames?: boolean }
): PlanRoster {
    const { data: battle } = useBattle(campaignId, battleId, {
        pausePolling: true,
    });

    const isPrepared = battle?.status === BattleStatus.PREPARED;

    const { characters, units } = useSetupRoster(campaignId, {
        enabled: isPrepared && (opts?.loadNames ?? true),
    });

    const entries: PlanRosterEntry[] = [];

    if (battle && isPrepared) {
        const nameById = new Map<string, string>([
            ...characters.map((c) => [c.id, c.name] as const),
            ...units.map((u) => [u.id, u.name] as const),
        ]);

        for (const entry of battle.participants) {
            const isUnit = entry.type !== ParticipantSourceType.CHARACTER;

            const count = isUnit ? entry.quantity || 1 : 1;

            const base = nameById.get(entry.id) ?? '';

            for (let i = 0; i < count; i++)
                entries.push({
                    ref: slotRef(entry.id, isUnit ? i + 1 : 0),
                    name: isUnit && count > 1 ? `${base} ${i + 1}` : base,
                    side: entry.side,
                    reserve: isReservedSlot(
                        { quantity: count, reserved: entry.reserved },
                        i
                    ),
                });
        }
    } else if (battle) {
        for (const p of battle.initiativeOrder ?? [])
            if (!p.battleData.object)
                entries.push({
                    ref: p.basicInfo.id,
                    name: p.basicInfo.name,
                    side: originalSide(p),
                    reserve: false,
                });

        for (const p of battle.pendingSummons ?? [])
            entries.push({
                ref: p.basicInfo.id,
                name: p.basicInfo.name,
                side: originalSide(p),
                reserve: isReserved(p),
            });
    }

    const names = new Map(entries.map((e) => [e.ref, e.name]));

    return {
        entries,
        reserve: entries.filter((e) => e.reserve),
        nameOf: (ref) => names.get(ref) ?? '',
        isPrepared,
        map: battle?.map
            ? { cols: battle.map.cols, rows: battle.map.rows }
            : null,
    };
}

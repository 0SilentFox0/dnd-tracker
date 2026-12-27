import { poolLeft } from '@/lib/utils/abilities/engine/core/run/usage';
import type { AbilityPool, BattleParticipant } from '@/types/battle';

export const usedOf = (p: BattleParticipant, key: string): number =>
    p.battleData.abilityUsage?.[key]?.battle ?? 0;

/** Uses up to `amount` of the pool, creating it when `pool` is given */
export function takeFromPool(
    p: BattleParticipant,
    key: string,
    amount: number,
    pool: AbilityPool | undefined = p.battleData.pools?.[key]
): BattleParticipant {
    if (!pool) return p;

    const withPool = {
        ...p,
        battleData: {
            ...p.battleData,
            pools: { ...p.battleData.pools, [key]: pool },
        },
    };

    const taken = Math.min(amount, poolLeft(withPool, key) ?? 0);

    if (taken <= 0) return p;

    const used = p.battleData.abilityUsage?.[key] ?? {
        battle: 0,
        round: 0,
        turn: 0,
    };

    return {
        ...withPool,
        battleData: {
            ...withPool.battleData,
            abilityUsage: {
                ...p.battleData.abilityUsage,
                [key]: {
                    ...used,
                    battle: used.battle + taken,
                    round: used.round + taken,
                    turn: used.turn + taken,
                },
            },
        },
    };
}

export function returnToPool(
    p: BattleParticipant,
    key: string,
    amount: number
): BattleParticipant {
    const used = p.battleData.abilityUsage?.[key];

    if (!used?.battle || amount <= 0) return p;

    const spent = Math.min(
        used.battle,
        p.battleData.pools?.[key]?.max ?? used.battle
    );

    return {
        ...p,
        battleData: {
            ...p.battleData,
            abilityUsage: {
                ...p.battleData.abilityUsage,
                [key]: { ...used, battle: Math.max(0, spent - amount) },
            },
        },
    };
}

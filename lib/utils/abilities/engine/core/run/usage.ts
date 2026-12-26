import type { Limits } from '@/lib/utils/abilities/schema';
import type { AbilityUsageCounter, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

type LimitedUse = Pick<ResolvedAbility, 'key' | 'limits'>;

const EMPTY: AbilityUsageCounter = { battle: 0, round: 0, turn: 0 };

function usageOf(p: BattleParticipant, key: string): AbilityUsageCounter {
    return p.battleData.abilityUsage?.[key] ?? EMPTY;
}

export function cooldownLeft(
    p: BattleParticipant,
    ability: LimitedUse,
    round: number
): number {
    const cooldown = ability.limits?.cooldownRounds;

    const { lastRound } = usageOf(p, ability.key);

    if (!cooldown || lastRound === undefined) return 0;

    return Math.max(0, lastRound + cooldown + 1 - round);
}

export function restUses(l: Limits): number | undefined {
    const uses = l.perRest?.uses;

    if (uses === undefined) return undefined;

    return typeof uses === 'number' ? uses : 0;
}

export function shortRegainOf(l: Limits): number | undefined {
    const n = l.perRest?.shortRegain;

    return typeof n === 'number' && n > 0 ? n : undefined;
}

export const battleLimit = (l: Limits): number | undefined =>
    l.perBattle ?? restUses(l);

export function poolLeft(p: BattleParticipant, key: string): number | null {
    const pool = p.battleData.pools?.[key];

    return pool ? Math.max(0, pool.max - usageOf(p, key).battle) : null;
}

export function poolAffordable(
    p: BattleParticipant,
    ability: LimitedUse
): boolean {
    const pool = ability.limits?.pool;

    if (!pool) return true;

    const left = poolLeft(p, pool.key);

    return left !== null && left >= pool.cost;
}

export function withinCountLimits(
    p: BattleParticipant,
    ability: LimitedUse
): boolean {
    const l = ability.limits;

    if (!l) return true;

    if (!poolAffordable(p, ability)) return false;

    const u = usageOf(p, ability.key);

    return !(
        (battleLimit(l) !== undefined &&
            u.battle >= (battleLimit(l) as number)) ||
        (l.perRound !== undefined && u.round >= l.perRound) ||
        (l.perTurn !== undefined && u.turn >= l.perTurn)
    );
}

export function withinLimits(
    p: BattleParticipant,
    ability: LimitedUse,
    round: number
): boolean {
    return (
        withinCountLimits(p, ability) && cooldownLeft(p, ability, round) === 0
    );
}

export function recordUse(
    p: BattleParticipant,
    key: string,
    round: number,
    pool?: { key: string; cost: number }
): BattleParticipant {
    const u = usageOf(p, key);

    const bump = (c: typeof u, n: number) => ({
        battle: c.battle + n,
        round: c.round + n,
        turn: c.turn + n,
        lastRound: round,
    });

    const usage = { ...p.battleData.abilityUsage, [key]: bump(u, 1) };

    if (pool) usage[pool.key] = bump(usageOf(p, pool.key), pool.cost);

    return { ...p, battleData: { ...p.battleData, abilityUsage: usage } };
}

export interface RollModUse {
    ownerId: string;
    abilityKey: string;
    pool?: { key: string; cost: number };
}

export function applyRollUses(
    ps: BattleParticipant[],
    uses: readonly RollModUse[] | undefined,
    round: number
): BattleParticipant[] {
    if (!uses?.length) return ps;

    return uses.reduce(
        (acc, u) =>
            acc.map((p) =>
                p.basicInfo.id === u.ownerId
                    ? recordUse(p, u.abilityKey, round, u.pool)
                    : p
            ),
        ps
    );
}

export function resetUsage(
    p: BattleParticipant,
    scope: 'round' | 'turn',
    keep?: (key: string) => boolean
): BattleParticipant {
    const usage = p.battleData.abilityUsage;

    if (!usage) return p;

    const next = Object.fromEntries(
        Object.entries(usage).map(([k, u]) => [
            k,
            keep?.(k) ? u : { ...u, [scope]: 0 },
        ])
    );

    return { ...p, battleData: { ...p.battleData, abilityUsage: next } };
}

/** Takes back what `recordUse` counted for a use that never happened */
export function refundUse(
    p: BattleParticipant,
    key: string,
    pool?: { key: string; cost: number }
): BattleParticipant {
    const drop = ({ lastRound: _, ...c }: AbilityUsageCounter, n: number) => ({
        battle: Math.max(0, c.battle - n),
        round: Math.max(0, c.round - n),
        turn: Math.max(0, c.turn - n),
    });

    const usage = {
        ...p.battleData.abilityUsage,
        [key]: drop(usageOf(p, key), 1),
    };

    if (pool) usage[pool.key] = drop(usageOf(p, pool.key), pool.cost);

    return { ...p, battleData: { ...p.battleData, abilityUsage: usage } };
}

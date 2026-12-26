import { EffectMarker } from '@/lib/constants/battle';
import {
    type ActionFlow,
    cellsConnected,
    cellsOf,
    conditionSourceIds,
    endOwnActionStates,
    findParticipant,
    footprint,
    footprintDistance,
    footprintSizeOf,
    gridOf,
    hasEffectMarker,
    isActive,
    isHostile,
    isOnMap,
    put,
    type Ruleset,
    type ServerStrike,
    textRef,
} from '@/lib/utils/battle/kit';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import {
    canReact,
    D20_REACH,
    pickMeleeAttack,
} from '@/systems/d20/rules/public';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface OpportunityInput {
    strike: ServerStrike;
    participants: BattleParticipant[];
    moverId: string;
    path: GridPoint[];
    start: GridPoint;
    map: BattleMapConfig;
    round: number;
    battleId: string;
    rules: Ruleset;
    rng: () => number;
    sceneState?: SystemSlot;
    inTow?: readonly string[];
}

export interface OpportunityResult {
    participants: BattleParticipant[];
    stopAt: GridPoint | null;
    cost: number;
    actions: BattleAction[];
    messages: LogLine[];
    sceneState?: SystemSlot;
}

const canProvoke = (
    e: BattleParticipant,
    moverId: string,
    ps: BattleParticipant[]
) =>
    canReact(e) &&
    !hasEffectMarker(e, EffectMarker.NO_FREE_ATTACKS) &&
    isOnMap(e) &&
    !conditionSourceIds(e, 'charmed', ps).includes(moverId);

const mayStrike = (
    { map, inTow }: OpportunityInput,
    mover: BattleParticipant,
    p: BattleParticipant
) => isHostile(map, mover, p) && isOnMap(p) && !inTow?.includes(p.basicInfo.id);

type MeleeEntry = { attack: ReturnType<typeof pickMeleeAttack>; range: number };

const meleeCache = () => {
    const cache = new Map<string, MeleeEntry>();

    return {
        of(e: BattleParticipant): MeleeEntry {
            const cached = cache.get(e.basicInfo.id);

            if (cached) return cached;

            const attack = pickMeleeAttack(e);

            const entry = {
                attack,
                range: attack
                    ? attack.reachCells || D20_REACH.meleeCells(e, attack)
                    : 0,
            };

            cache.set(e.basicInfo.id, entry);

            return entry;
        },
        drop: (id: string) => cache.delete(id),
    };
};

export function resolveOpportunityAttacks(
    input: OpportunityInput
): OpportunityResult {
    const { moverId, path, start, round, battleId, rules, rng } = input;

    const flow: ActionFlow = {
        ps: input.participants,
        messages: [],
        summons: [],
        ctx: { round, rng, map: input.map, rules },
        sceneState: input.sceneState,
    };

    const actions: BattleAction[] = [];

    const messages: LogLine[] = [];

    const finish = (stopAt: GridPoint | null, cost: number) => ({
        participants: flow.ps,
        stopAt,
        cost,
        actions,
        messages,
        sceneState: flow.sceneState,
    });

    const mover0 = findParticipant(flow.ps, moverId);

    if (!mover0 || hasEffectMarker(mover0, EffectMarker.DISENGAGED))
        return finish(null, path.length);

    const grid = gridOf(input.map);

    const size = footprintSizeOf(mover0, grid);

    const enemies = flow.ps
.filter((p) => mayStrike(input, mover0, p))
        .map((p) => ({ id: p.basicInfo.id, reach: cellsOf(p, grid) }));

    const melee = meleeCache();

    let fromCells = footprint(start, size, grid);

    for (let i = 0; i < path.length; i++) {
        const from = i === 0 ? start : path[i - 1];

        const toCells = footprint(path[i], size, grid);

        for (const { id, reach } of enemies) {
            const e = findParticipant(flow.ps, id);

            if (!e || !canProvoke(e, moverId, input.participants)) continue;

            const { attack, range } = melee.of(e);

            if (
                !attack ||
                footprintDistance(fromCells, reach, grid) > range ||
                footprintDistance(toCells, reach, grid) <= range ||
                !cellsConnected(input.map, 'sight', fromCells, reach)
            )
                continue;

            const mover = findParticipant(flow.ps, moverId) ?? mover0;

            put(flow, {
                ...mover,
                battleData: { ...mover.battleData, position: from },
            });
            put(
                flow,
                endOwnActionStates({
                    ...e,
                    actionFlags: { ...e.actionFlags, hasUsedReaction: true },
                })
            );

            messages.push(
                textRef('battleActions.opportunity.attack', {
                    attacker: e.basicInfo.name,
                    mover: mover.basicInfo.name,
                })
            );

            const { battleAction } = input.strike({
                flow,
                attackerId: id,
                targetId: moverId,
                attack,
                currentRound: round,
                battleId,
                rng,
                label: 'opportunity',
            });

            actions.push(battleAction);

            melee.drop(id);

            const after = findParticipant(flow.ps, moverId);

            if (!after || !isActive(after)) {
                messages.push(...flow.messages);

                return finish(
                    from,
                    Math.hypot(from.x - start.x, from.y - start.y)
                );
            }
        }

        fromCells = toCells;
    }

    messages.push(...flow.messages);

    return finish(null, path.length);
}

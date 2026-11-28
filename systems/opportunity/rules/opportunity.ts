import { EffectMarker } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import type { ServerStrike } from '@/lib/utils/battle/actions/types';
import { type ActionFlow, put } from '@/lib/utils/battle/common/action-flow';
import { conditionSourceIds } from '@/lib/utils/battle/conditions';
import {
    cellsConnected,
    cellsOf,
    footprint,
    footprintDistance,
    footprintSizeOf,
    gridOf,
    isOnMap,
} from '@/lib/utils/battle/grid';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type { Ruleset } from '@/lib/utils/rules';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import { D20_REACH } from '@/systems/d20/rules/attack/ability';
import {
    canReact,
    pickMeleeAttack,
} from '@/systems/d20/rules/reactions/reaction';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';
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
    isOnMap(e) &&
    !conditionSourceIds(e, 'charmed', ps).includes(moverId);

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

    const mover0 = findParticipant(flow.ps, moverId);

    if (!mover0 || hasEffectMarker(mover0, EffectMarker.DISENGAGED))
        return {
            participants: flow.ps,
            stopAt: null,
            cost: path.length,
            actions,
            messages,
            sceneState: flow.sceneState,
        };

    const grid = gridOf(input.map);

    const size = footprintSizeOf(mover0, grid);

    const enemies = flow.ps
        .filter((p) => isHostile(input.map, mover0, p) && isOnMap(p))
        .map((p) => ({ id: p.basicInfo.id, reach: cellsOf(p, grid) }));

    const melee = new Map<
        string,
        { attack: ReturnType<typeof pickMeleeAttack>; range: number }
    >();

    const meleeOf = (e: BattleParticipant) => {
        const cached = melee.get(e.basicInfo.id);

        if (cached) return cached;

        const attack = pickMeleeAttack(e);

        const entry = {
            attack,
            range: attack
                ? attack.reachCells || D20_REACH.meleeCells(e, attack)
                : 0,
        };

        melee.set(e.basicInfo.id, entry);

        return entry;
    };

    let fromCells = footprint(start, size, grid);

    for (let i = 0; i < path.length; i++) {
        const from = i === 0 ? start : path[i - 1];

        const toCells = footprint(path[i], size, grid);

        for (const { id, reach } of enemies) {
            const e = findParticipant(flow.ps, id);

            if (!e || !canProvoke(e, moverId, input.participants)) continue;

            const { attack, range } = meleeOf(e);

            if (!attack) continue;

            if (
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
            put(flow, {
                ...e,
                actionFlags: { ...e.actionFlags, hasUsedReaction: true },
            });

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

            melee.delete(id);

            const after = findParticipant(flow.ps, moverId);

            if (!after || !isActive(after)) {
                messages.push(...flow.messages);

                return {
                    participants: flow.ps,
                    stopAt: from,
                    cost: Math.hypot(from.x - start.x, from.y - start.y),
                    actions,
                    messages,
                    sceneState: flow.sceneState,
                };
            }
        }

        fromCells = toCells;
    }

    messages.push(...flow.messages);

    return {
        participants: flow.ps,
        stopAt: null,
        cost: path.length,
        actions,
        messages,
        sceneState: flow.sceneState,
    };
}

import type { MazeEnv } from './maze-op-types';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { isEscaped } from '@/lib/utils/abilities/engine/core/participants';
import { currentOf } from '@/lib/utils/battle/common/control';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import {
    heroTunnel,
    isPlaced,
    mazeAwareness,
    nearestFree,
} from '@/lib/utils/battle/modes/maze';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import { returnedToReserve } from '@/lib/utils/battle/participant/presence/reserve';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    battleActionToEvent,
    type NewBattleEvent,
    rejectAction,
} from '@/lib/utils/battle/store';
import { advanceAfterRemoval } from '@/lib/utils/battle/turn';
import { reanchorTurnIndex } from '@/lib/utils/battle/turn/reanchor-turn-index';
import { originalSide } from '@/lib/utils/battle/turn/victory/original-side';
import { planHolds } from '@/lib/utils/battle/turn/victory/victory';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, MazeConfig } from '@/types/battle/grid';

const isDead = (p: BattleParticipant) =>
    p.combatStats.status === CombatStatus.DEAD;

// an enchanted unit stays on its starting side, as in the victory check
const leaves = (p: BattleParticipant) =>
    originalSide(p) === ParticipantSide.ENEMY &&
    (!!p.basicInfo.isExtraTurnSlot || !isDead(p));

const entersTunnel = (p: BattleParticipant) =>
    originalSide(p) === ParticipantSide.ALLY &&
    !p.basicInfo.isExtraTurnSlot &&
    !isDead(p) &&
    !isEscaped(p);

function turnAfter(
    ctx: BattleMutationContext,
    remaining: BattleParticipant[],
    pending: BattleParticipant[],
    map: BattleMapConfig
) {
    const current = currentOf(ctx);

    const kept = current
        ? reanchorTurnIndex(ctx.participants, remaining, ctx.scene.turnIndex)
        : null;

    if (kept !== null || remaining.length === 0)
        return {
            participants: remaining,
            pending,
            scene: { turnIndex: kept ?? 0 },
            events: [],
        };

    const before = ctx.participants
        .slice(0, ctx.scene.turnIndex)
        .filter((p) => !leaves(p)).length;

    const advanced = advanceAfterRemoval({
        participants: remaining,
        pending,
        scene: ctx.scene,
        map,
        rules: ctx.meta.rules,
        hold: planHolds(ctx.meta.plan),
        before,
    });

    return {
        participants: advanced.participants,
        pending: advanced.pending,
        scene: advanced.scene,
        events: advanced.actions.map(battleActionToEvent),
    };
}

/** "1 tunnel": enemies vanish into the DM reserve, the rest of the map is an open room, heroes stand in a straight tunnel from the center to the new edge exit; the first by initiative is next to the exit. */
export function tunnelMutation(
    ctx: BattleMutationContext,
    { map: base, grid: current }: MazeEnv,
    event: NewBattleEvent
): MutationResult {
    const heroes = ctx.participants.filter(entersTunnel);

    const tunnel =
        heroTunnel(base, current.maze.exit, heroes.length) ??
        rejectAction(MAZE_TEXTS.tunnelTooShort(heroes.length));

    const nextMaze: MazeConfig = {
        ...current.maze,
        starts: undefined,
        walls: tunnel.walls,
        exit: tunnel.exit,
        teleports: [],
        fog: [],
        marks: {},
        moved: true,
    };

    const grid = { ...current, maze: nextMaze };

    const spotOf = new Map(
        heroes.map((h, i) => [
            h.basicInfo.id,
            tunnel.cells[tunnel.cells.length - 2 - i],
        ])
    );

    const inTunnel = new Set(tunnel.cells.map(cellKey));

    const taken = new Set(inTunnel);

    const stays = ctx.participants
        .filter((p) => !leaves(p) && !spotOf.has(p.basicInfo.id))
        .filter(isPlaced);

    stays.forEach((p) => taken.add(cellKey(p.battleData.position)));

    // corpses and fallen units lying on the tunnel line shift into the adjacent room
    const shifted = new Map(
        stays.flatMap((p) => {
            const at = p.battleData.position;

            if (!inTunnel.has(cellKey(at))) return [];

            const free = nearestFree(base, at, taken);

            if (free) taken.add(cellKey(free));

            return free ? [[p.basicInfo.id, free] as const] : [];
        })
    );

    const remaining = ctx.participants
        .filter((p) => !leaves(p))
        .map((p) => {
            const at = spotOf.get(p.basicInfo.id);

            if (at)
                return {
                    ...p,
                    battleData: {
                        ...p.battleData,
                        position: at,
                        facing: tunnel.dir,
                    },
                };

            const moved = shifted.get(p.basicInfo.id);

            return moved
                ? { ...p, battleData: { ...p.battleData, position: moved } }
                : p;
        });

    const reserve = ctx.participants
        .filter((p) => leaves(p) && !p.basicInfo.isExtraTurnSlot)
        .map(returnedToReserve);

    const map = { ...base, maze: nextMaze };

    const turn = turnAfter(ctx, remaining, [...ctx.pending, ...reserve], map);

    const awareness = mazeAwareness(grid, {
        participants: turn.participants,
        round: ctx.scene.round,
        sleep: true,
    });

    return {
        participants: awareness.participants,
        pending: turn.pending,
        scene: { ...turn.scene, map },
        events: [event, ...turn.events, ...awareness.events],
    };
}

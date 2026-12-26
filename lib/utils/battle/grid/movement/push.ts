import {
    cellDistance,
    cellLine,
    footprint,
    footprintDistance,
    gridOf,
    samePoint,
} from '@/lib/utils/battle/grid/geometry';
import { hexAwayStep } from '@/lib/utils/battle/grid/hex';
import { edgeBlocks } from '@/lib/utils/battle/grid/obstacles/edges';
import {
    canStand,
    footprintSizeOf,
    nearestStandable,
} from '@/lib/utils/battle/grid/occupancy';
import { barrierStepper } from '@/lib/utils/battle/spell/zones/barrier';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle/grid';

export const awayStep = (
    from: GridPoint,
    at: GridPoint,
    grid: GridKind
): GridPoint =>
    grid === 'hex'
        ? hexAwayStep(from, at)
        : {
              x: at.x + Math.sign(at.x - from.x),
              y: at.y + Math.sign(at.y - from.y),
          };

export const towardStep = (
    to: GridPoint,
    at: GridPoint,
    grid: GridKind
): GridPoint =>
    grid === 'hex'
        ? (cellLine(at, to, grid)[1] ?? at)
        : {
              x: at.x + Math.sign(to.x - at.x),
              y: at.y + Math.sign(to.y - at.y),
          };

export interface ForceMoveOpts {
    mode: 'away' | 'toward' | 'toCell';
    from: GridPoint;
    to?: GridPoint;
    cells: number;
    teleport?: boolean;
    /** A teleport onto a taken cell lands on the nearest free one instead of failing */
    nearest?: boolean;
    rules: Ruleset;
}

export function forceMove(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    target: BattleParticipant,
    opts: ForceMoveOpts
): { position: GridPoint; steps: number } {
    const grid = gridOf(map);

    const size = footprintSizeOf(target, grid);

    const start = target.battleData.position as GridPoint;

    if (opts.teleport) {
        const { to } = opts;

        if (!to || samePoint(to, start)) return { position: start, steps: 0 };

        const landing =
            canStand(map, participants, target, to) || !opts.nearest
                ? to
                : nearestStandable(map, participants, target, to);

        const steps = landing ? cellDistance(start, landing, grid) : 0;

        if (
            !landing ||
            steps > opts.cells ||
            !canStand(map, participants, target, landing)
        )
            return { position: start, steps: 0 };

        return { position: landing, steps };
    }

    const goal = opts.mode === 'toCell' ? opts.to : opts.from;

    if (!goal) return { position: start, steps: 0 };

    const barrier = barrierStepper(map, participants, target, opts.rules);

    let position = start;

    let steps = 0;

    while (steps < opts.cells) {
        if (
            opts.mode === 'toward' &&
            footprintDistance(
                footprint(position, size, grid),
                [opts.from],
                grid
            ) <= 1
        )
            break;

        if (opts.mode === 'toCell' && samePoint(position, goal)) break;

        const next =
            opts.mode === 'away'
                ? awayStep(opts.from, position, grid)
                : towardStep(goal, position, grid);

        if (samePoint(next, position)) break;

        const dx = next.x - position.x;

        const dy = next.y - position.y;

        const crossingBlocked = footprint(position, size, grid).some((c) =>
            edgeBlocks(map, c, { x: c.x + dx, y: c.y + dy }, 'move')
        );

        if (crossingBlocked) break;

        if (barrier?.(position, next)) break;

        if (!canStand(map, participants, target, next)) break;

        position = next;
        steps += 1;
    }

    return { position, steps };
}

export const pushAway = (
    map: BattleMapConfig,
    participants: BattleParticipant[],
    from: GridPoint,
    target: BattleParticipant,
    cells: number,
    rules: Ruleset
) => forceMove(map, participants, target, { mode: 'away', from, cells, rules });

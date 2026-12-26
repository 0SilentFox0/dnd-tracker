import { mazeLitScene } from './light';
import {
    lineClear,
    mazeVision,
    seesParticipant,
    torchSees,
    viewpointOf,
} from './vision';

import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { type MazeGrid, mazeGridOf } from '@/lib/utils/battle/modes/maze/grid';
import { canStep, wallSet } from '@/lib/utils/battle/modes/maze/walls';
import { canSee } from '@/lib/utils/battle/vision/can-see';
import { isBlindTarget } from '@/lib/utils/battle/vision/invisible';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

function seesCell(
    grid: MazeGrid,
    viewer: BattleParticipant,
    cell: GridPoint
): boolean {
    const view = viewpointOf(viewer);

    return !!view && mazeVision(grid, view).has(cellKey(cell));
}

export function seesTarget(
    grid: MazeGrid,
    viewer: BattleParticipant,
    target: BattleParticipant
): boolean {
    const view = viewpointOf(viewer);

    const to = target.battleData.position;

    if (!view || !to) return true;

    return (
        seesParticipant(grid, mazeVision(grid, view), view.position, to) ||
        torchSees(grid, viewer, to)
    );
}

export function meleeWallBetween(
    grid: MazeGrid,
    attacker: BattleParticipant,
    target: BattleParticipant
): boolean {
    const a = attacker.battleData.position;

    const b = target.battleData.position;

    return !!a && !!b && !canStep(grid, wallSet(grid.maze), a, b);
}

export function mazeAimHidden(
    map: BattleMapConfig | null | undefined,
    caster: BattleParticipant,
    aim: GridPoint
): boolean {
    const grid = mazeGridOf(map);

    return !!grid && !seesCell(grid, caster, aim);
}

/** Geometry plus light: a lit-or-darkvision check on top of cone and walls. */
export function seesTargetLit(
    map: BattleMapConfig | null | undefined,
    viewer: BattleParticipant,
    target: BattleParticipant,
    cellFeet: number,
    participants?: BattleParticipant[]
): boolean {
    const grid = mazeGridOf(map);

    const at = target.battleData.position;

    if (!grid || !at) return true;

    return canSee(viewer, at, {
        ...mazeLitScene(map, grid, participants ?? [viewer, target], cellFeet),
        inView: () => seesTarget(grid, viewer, target),
    });
}

function wallsBetween(
    grid: MazeGrid,
    a: BattleParticipant,
    b: BattleParticipant
): boolean {
    const [from, to] = [a, b].map((p) => p.battleData.position);

    return !!from && !!to && !lineClear(grid, from, to);
}

export function mazeTargetHidden(
    map: BattleMapConfig | null | undefined,
    caster: BattleParticipant,
    targets: BattleParticipant[],
    cellFeet: number,
    participants?: BattleParticipant[]
): boolean {
    const grid = mazeGridOf(map);

    return (
        !!grid &&
        targets.some((t) =>
            isBlindTarget(caster, t, participants ?? targets)
                ? wallsBetween(grid, caster, t)
                : !seesTargetLit(map, caster, t, cellFeet, participants)
        )
    );
}

export function mazeLineBlocked(grid: MazeGrid, line: GridPoint[]): boolean {
    const walls = wallSet(grid.maze);

    return line.some((c, i) => i > 0 && !canStep(grid, walls, line[i - 1], c));
}

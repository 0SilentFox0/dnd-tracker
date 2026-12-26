import {
    generate,
    positionsOf,
    reshuffle,
    scatterStarts,
} from './maze-generate';
import { look } from './maze-look-op';
import { edited, finish, type OpHandler } from './maze-op-types';

import {
    BattleStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import {
    cellKey,
    inBounds,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import {
    allReachExit,
    featureKeys,
    type GridSize,
    inShape,
    inStartZone,
    type MazeGrid,
    onMazeField,
    parseEdgeKey,
} from '@/lib/utils/battle/modes/maze';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import { expandIllusionGroups } from '@/lib/utils/battle/modes/maze/visibility/illusion';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { rejectAction } from '@/lib/utils/battle/store';
import type { MazeActionData } from '@/types/api';

function canonicalEdge(key: string, grid: GridSize): string {
    const { a, b, side } = parseEdgeKey(key);

    if (!inBounds(grid, a) || !inBounds(grid, b))
        return rejectAction(MAZE_TEXTS.edgeOutside);

    return `${cellKey(a)}:${side}`;
}

function canonicalCell(key: string, grid: GridSize): string {
    const cell = parseCellKey(key);

    return inBounds(grid, cell)
        ? cellKey(cell)
        : rejectAction(MAZE_TEXTS.cellOutside);
}

function assertReachable(ctx: BattleMutationContext, grid: MazeGrid) {
    if (!allReachExit(grid, positionsOf(ctx.participants)))
        rejectAction(MAZE_TEXTS.walledIn);
}

const walls: OpHandler<'walls'> = (ctx, { map, grid }, body) => {
    const next = new Set(grid.maze.walls);

    for (const key of body.remove) next.delete(canonicalEdge(key, grid));

    for (const key of body.add) next.add(canonicalEdge(key, grid));

    const updated = { ...grid.maze, walls: [...next].sort() };

    assertReachable(ctx, { ...grid, maze: updated });

    return edited(ctx, map, updated);
};

const exit: OpHandler<'exit'> = (ctx, { map, grid }, body) => {
    if (!inBounds(grid, body.cell) || !inShape(grid, body.cell))
        rejectAction(MAZE_TEXTS.cellOutside);

    if (inStartZone(grid.maze, body.cell)) rejectAction(MAZE_TEXTS.exitInStart);

    if (
        grid.maze.teleports
            .flat()
            .some((c) => cellKey(c) === cellKey(body.cell))
    )
        rejectAction(MAZE_TEXTS.exitOnTeleport);

    const updated = { ...grid.maze, exit: body.cell };

    assertReachable(ctx, { ...grid, maze: updated });

    return edited(ctx, map, updated);
};

const teleport: OpHandler<'teleport'> = (ctx, { map, grid }, body) => {
    let teleports = grid.maze.teleports;

    if (body.removeAt) {
        const at = cellKey(body.removeAt);

        teleports = teleports.filter(
            (pair) => !pair.some((c) => cellKey(c) === at)
        );
    }

    if (body.pair) {
        const keys = body.pair.map(cellKey);

        const taken = new Set([
            ...featureKeys({ exit: grid.maze.exit, teleports }),
            ...positionsOf(ctx.participants).map(cellKey),
        ]);

        if (
            !body.pair.every((c) => inBounds(grid, c)) ||
            keys[0] === keys[1] ||
            keys.some((k) => taken.has(k))
        )
            rejectAction(MAZE_TEXTS.teleportBlocked);

        teleports = [...teleports, body.pair];
    } else if (!body.removeAt) {
        rejectAction(MAZE_TEXTS.teleportMissing);
    }

    const updated = { ...grid.maze, teleports };

    assertReachable(ctx, { ...grid, maze: updated });

    return edited(ctx, map, updated);
};

const fog: OpHandler<'fog'> = (ctx, { map, grid }, body) => {
    const next = new Set(grid.maze.fog);

    for (const key of body.cells) {
        const cell = canonicalCell(key, grid);

        if (body.on) next.add(cell);
        else next.delete(cell);
    }

    return edited(ctx, map, { ...grid.maze, fog: [...next] });
};

const dark: OpHandler<'dark'> = (ctx, { map, grid }, body) =>
    finish({
        ctx,
        map,
        maze: { ...grid.maze, dark: body.on },
        text: body.on ? MAZE_TEXTS.ops.darkOn : MAZE_TEXTS.ops.darkOff,
    });

const illusion: OpHandler<'illusion'> = (ctx, { map, grid }, body) => {
    const byId = new Map(ctx.participants.map((p) => [p.basicInfo.id, p]));

    const ok = (id: string) => {
        const p = byId.get(id);

        return (
            !!p &&
            p.basicInfo.sourceType === ParticipantSourceType.CHARACTER &&
            p.basicInfo.side === ParticipantSide.ALLY &&
            onMazeField(p)
        );
    };

    const pairs = body.groups
        ? expandIllusionGroups(body.groups)
        : (body.pairs ?? []);

    const heroIds = body.groups
        ? body.groups.flatMap((group) => group.heroes.map((hero) => hero.id))
        : pairs.flatMap((pair) => [pair.a, pair.b]);

    if (heroIds.length && ctx.scene.status !== BattleStatus.ACTIVE)
        rejectAction(MAZE_TEXTS.illusionNotActive);

    if (!heroIds.every(ok)) rejectAction(MAZE_TEXTS.illusionInvalid);

    const text = heroIds.length
        ? MAZE_TEXTS.ops.illusionOn
        : MAZE_TEXTS.ops.illusionOff;

    return finish({
        ctx,
        map,
        maze: {
            ...grid.maze,
            illusionSwap: body.groups
                ? { pairs: [], groups: body.groups }
                : { pairs, groups: [] },
        },
        text,
    });
};

export const MAZE_OPS: { [K in MazeActionData['op']]: OpHandler<K> } = {
    generate,
    reshuffle,
    walls,
    exit,
    teleport,
    fog,
    dark,
    illusion,
    look,
    scatterStarts,
};

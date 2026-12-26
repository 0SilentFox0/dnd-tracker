import { finish, type OpHandler } from './maze-op-types';
import { fitLook, resized } from './maze-resize';
import { tunnelMutation } from './maze-tunnel';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    generateMaze,
    type GridSize,
    inShape,
    inwardFacing,
    isStartCell,
    mazeAwareness,
    type MazeGrid,
    mazeHeroes,
    mulberry32,
    onMazeField,
    placeMazeParticipants,
    reshuffleMaze,
    type Rng,
    scatterFreeStarts,
    seedFrom,
} from '@/lib/utils/battle/modes/maze';
import {
    blockedWithShape,
    shapeCells,
} from '@/lib/utils/battle/modes/maze/generation/shape';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import { mazeOpEvent } from '@/lib/utils/battle/modes/maze/visibility/illusion';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { rejectAction } from '@/lib/utils/battle/store';
import { rngOf } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export const positionsOf = (participants: BattleParticipant[]): GridPoint[] =>
    participants.filter(onMazeField).map((p) => p.battleData.position);

const seedOf = (ctx: BattleMutationContext) => seedFrom(rngOf(ctx));

function withPositions(
    participants: BattleParticipant[],
    positions: Record<string, GridPoint>,
    grid: GridSize
): BattleParticipant[] {
    return participants.map((p) => {
        const position = positions[p.basicInfo.id];

        if (!position) return p;

        return {
            ...p,
            battleData: {
                ...p.battleData,
                position,
                ...(p.basicInfo.side === ParticipantSide.ALLY && {
                    facing: inwardFacing(grid, position),
                }),
            },
        };
    });
}

function heroStarts(
    ctx: BattleMutationContext,
    grid: MazeGrid,
    rnd: Rng,
    mustReachExit = false
) {
    const heroes = mazeHeroes(ctx.participants);

    const heroIds = new Set(heroes.map((h) => h.basicInfo.id));

    const others = ctx.participants.filter((p) => !heroIds.has(p.basicInfo.id));

    const scatter = () => {
        const out = scatterFreeStarts(
            grid,
            {
                heroIds: [...heroIds],
                others: positionsOf(others),
                mustReachExit,
            },
            rnd
        );

        return 'error' in out ? rejectAction(out.error) : out.starts;
    };

    return { heroes, heroIds, scatter };
}

export const generate: OpHandler<'generate'> = (base, env, body) => {
    const { grid: current } = env;

    if (current.maze.moved) rejectAction(MAZE_TEXTS.alreadyMoved);

    const fit =
        body.size && (body.size !== env.map.cols || body.size !== env.map.rows)
            ? resized(env.map, body.size, base.participants)
            : null;

    const map = fit?.map ?? env.map;

    const ctx = fit ? { ...base, participants: fit.participants } : base;

    const shape = body.shape ?? current.maze.shape;

    const inside = shapeCells(shape, map.cols, map.rows);

    const grid: MazeGrid = {
        cols: map.cols,
        rows: map.rows,
        ...(inside ? { inside } : {}),
        maze: { ...current.maze, shape, exit: body.exit, starts: undefined },
    };

    const rnd = mulberry32(seedOf(ctx));

    const { heroes, heroIds, scatter } = heroStarts(ctx, grid, rnd);

    const edgeHeroes =
        !fit &&
        heroes.every(
            (h) =>
                h.battleData.position &&
                isStartCell(grid, h.battleData.position) &&
                inShape(grid, h.battleData.position)
        );

    const participants = placeMazeParticipants(
        grid,
        edgeHeroes
            ? ctx.participants
            : withPositions(ctx.participants, scatter(), grid)
    );

    const generated = generateMaze({
        grid,
        shape,
        difficulty: body.difficulty,
        teleportPairs: body.teleportPairs,
        fogPatches: body.fogPatches,
        exit: body.exit,
        positions: positionsOf(
            participants.filter((p) => !heroIds.has(p.basicInfo.id))
        ),
        starts: positionsOf(
            participants.filter((p) => heroIds.has(p.basicInfo.id))
        ),
        seed: seedFrom(rnd),
    });

    if ('error' in generated) return rejectAction(generated.error);

    const blocked = blockedWithShape(map, shape);

    return finish({
        ctx,
        map: { ...map, blocked },
        maze: {
            ...generated,
            dark: current.maze.dark,
            marks: {},
            ...(current.maze.look && {
                look: fit
                    ? fitLook(current.maze.look, fit.map.cols)
                    : current.maze.look,
            }),
        },
        text: MAZE_TEXTS.ops.generate,
        extra: { participants },
    });
};

export const reshuffle: OpHandler<'reshuffle'> = (ctx, env, body) => {
    if (body.mode === 'tunnel')
        return tunnelMutation(
            ctx,
            env,
            mazeOpEvent(ctx.scene.round, MAZE_TEXTS.ops.tunnel, 'reshuffle')
        );

    const { map, grid } = env;

    const field = ctx.participants.filter(onMazeField);

    const result = reshuffleMaze({
        grid,
        maze: grid.maze,
        mode: body.mode,
        participantIds: field.map((p) => p.basicInfo.id),
        positions: Object.fromEntries(
            field.map((p) => [p.basicInfo.id, p.battleData.position])
        ),
        teleportPairs: body.teleportPairs,
        fogPatches: body.fogPatches,
        seed: seedOf(ctx),
    });

    if ('error' in result) return rejectAction(result.error);

    const moved =
        body.mode === 'scatter'
            ? withPositions(ctx.participants, result.positions, grid)
            : ctx.participants;

    const awareness = mazeAwareness(
        { ...grid, maze: result.maze },
        { participants: moved, round: ctx.scene.round, sleep: true }
    );

    return finish({
        ctx,
        map,
        maze: result.maze,
        text: MAZE_TEXTS.ops.reshuffle,
        kind: 'reshuffle',
        extra: {
            participants: awareness.participants,
            events: awareness.events,
        },
    });
};

export const scatterStarts: OpHandler<'scatterStarts'> = (
    ctx,
    { map, grid }
) => {
    if (grid.maze.moved) rejectAction(MAZE_TEXTS.alreadyMoved);

    const { scatter } = heroStarts(ctx, grid, mulberry32(seedOf(ctx)), true);

    return finish({
        ctx,
        map,
        maze: grid.maze,
        text: MAZE_TEXTS.ops.scatterStarts,
        extra: {
            participants: withPositions(ctx.participants, scatter(), grid),
        },
    });
};

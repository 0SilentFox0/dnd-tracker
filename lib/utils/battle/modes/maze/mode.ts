import type { MapModeDefinition } from '../types';
import { withMazeAwareness } from './awareness';
import { emptyMaze } from './constants';
import { mazeChange } from './delta';
import { mazeGridOf } from './grid';
import { areIllusionFoes, illusionPairs, pruneIllusion } from './illusion';
import { mazeLitCells } from './light';
import { mazeMoveZone } from './move-zone';
import { mazeBudgetLeft, placeMazeParticipants } from './movement';
import { mazePlacementError, placeInMaze } from './placement';
import { mazeForPlayer, mazeGuise } from './player';
import { nearestMazeCell } from './revive';
import {
    mazeAimHidden,
    mazeLineBlocked,
    mazeTargetHidden,
    meleeWallBetween,
    seesTargetLit,
} from './sight';
import { startMaze } from './start';
import { MAZE_TEXTS } from './texts';
import { mazeSeesCells, mazeUnseenIds } from './view';
import { mazeFxVisible, mazeLogVisible } from './view-mask';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import { inPlay } from '@/lib/utils/abilities/engine/core/participants';
import { currentMapOf } from '@/lib/utils/battle/store/current-map';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { LIGHT_TEXTS } from '@/lib/utils/battle/vision/texts';
import type { BattleMapConfig, MazeConfig } from '@/types/battle-grid';

const gridOf = (map: BattleMapConfig) => mazeGridOf(map)!;

export const mazeMode: MapModeDefinition<MazeConfig> = {
    key: 'maze',
    grids: ['square'],
    configOf: (map) => map?.maze ?? null,
    withConfig: (map, maze) => ({ ...map, maze }),
    emptyConfig: () => emptyMaze(),
    server: {
        onStart: ({ map, order }) => startMaze(map, order),
        afterMutation: ({ map, scene, result }) =>
            withMazeAwareness(map, scene, result),
        afterSettle: ({ map, scene, result }) =>
            pruneIllusion(currentMapOf(result.scene, map), scene, result),
        blockedText: (maze) => (maze.dark ? API_ERRORS.MAZE_DARK : null),
        placeAll: ({ map, config, participants }) => {
            const grid = mazeGridOf({ ...map, maze: config });

            return grid
                ? placeMazeParticipants(grid, participants)
                : participants;
        },
        placeOne: ({ map, config, participants, mover, to }) => {
            const grid = { ...map, maze: config };

            const error = mazePlacementError(grid, { participants, mover, to });

            if (error) throw new BattleRuleError('action_rejected', error);

            return placeInMaze(grid, mover, to);
        },
        placeRevived: ({ map, config, participants, mover, from }) =>
            nearestMazeCell(
                { ...map, maze: config },
                participants,
                mover,
                from
            ),
        onEnter: ({ participant }) =>
            participant.basicInfo.side === ParticipantSide.ENEMY
                ? {
                      ...participant,
                      battleData: { ...participant.battleData, dormant: true },
                  }
                : participant,
        onReset: (maze) => ({
            ...maze,
            marks: {},
            dark: false,
            moved: false,
            illusionSwap: { pairs: [] },
        }),
        patchableFields: ['facing'],
    },
    engine: {
        areHostile: ({ config, a, b }) =>
            areIllusionFoes(
                illusionPairs(config),
                a.basicInfo.id,
                b.basicInfo.id
            )
                ? true
                : undefined,
        sees: ({ map, viewer, target, cellFeet, participants }) =>
            seesTargetLit(map, viewer, target, cellFeet, participants),
        unseenIds: ({ map, participants, userIds, cellFeet }) =>
            mazeUnseenIds(map, participants, userIds, cellFeet),
        seesCells: ({ map, participants, userIds, cellFeet }) =>
            mazeSeesCells(map, participants, userIds, cellFeet),
        forPlayer: ({ config, map, participants, userIds }) =>
            mazeForPlayer(map, config, participants, userIds),
        guise: ({ config, participants, userId }) =>
            mazeGuise(config, participants, userId),
        aimHiddenText: ({ map, caster, cell }) =>
            mazeAimHidden(map, caster, cell)
                ? textRef(MAZE_TEXTS.aimOutOfSight)
                : null,
        targetHiddenText: ({ map, caster, targets, cellFeet, participants }) =>
            mazeTargetHidden(map, caster, targets, cellFeet, participants)
                ? textRef(LIGHT_TEXTS.targetOutOfSight)
                : null,
        meleeBlockedText: ({ map, attacker, target }) =>
            meleeWallBetween(gridOf(map), attacker, target)
                ? textRef(MAZE_TEXTS.wallBetween)
                : null,
        engages: ({ map, attacker, neighbour }) =>
            inPlay(neighbour) &&
            !meleeWallBetween(gridOf(map), attacker, neighbour),
        walls: ({ config }) => config.walls ?? [],
        litCells: ({ map }) => mazeLitCells(gridOf(map)),
        lineBlocked: ({ map, line }) => mazeLineBlocked(gridOf(map), line),
        moveZone: mazeMoveZone,
        movementLeft: ({ mover }) => mazeBudgetLeft(mover),
    },
    client: {
        deltaOf: mazeChange,
        mergeDelta: (cached, patch) => ({ ...cached, ...patch }),
        logVisible: mazeLogVisible,
        fxVisible: mazeFxVisible,
    },
};

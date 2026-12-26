import { disguiseFor, illusionPairs } from './illusion';
import type { DisguiseOf } from './illusion-mask';
import { mazeLitScene } from './light';
import {
    seesParticipant,
    torchSees,
    unionVision,
    type Viewpoint,
    viewpointOf,
} from './vision';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import {
    inPlay,
    isActive,
    isEscaped,
} from '@/lib/utils/abilities/engine/core/participants';
import { cellKey, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { type MazeGrid, mazeGridOf } from '@/lib/utils/battle/modes/maze/grid';
import { isMazeHero, isPlaced } from '@/lib/utils/battle/modes/maze/status';
import { edgeCells } from '@/lib/utils/battle/modes/maze/walls';
import type { ModeView } from '@/lib/utils/battle/modes/types';
import type { DmIds } from '@/lib/utils/battle/participant/control/control-ownership';
import { renamesOf } from '@/lib/utils/battle/view/rename';
import { canSee, type CanSeeScene } from '@/lib/utils/battle/vision/can-see';
import { isUnseenInvisible } from '@/lib/utils/battle/vision/invisible';
import { playerIdsOf } from '@/lib/utils/battle/vision/lookers';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint, IllusionPair } from '@/types/battle/grid';

export type MazeRole = 'dm' | 'player' | 'spectator';

export interface MazeView extends ModeView {
    role: MazeRole;
    partyCells: ReadonlySet<string> | null;
    showWalls: (edge: string) => boolean;
    showTeleportLinks: boolean;
    showFog: boolean;
    showExit: boolean;
    mazeDark: boolean;
    disguiseOf?: DisguiseOf;
    disguiseNames?: ReadonlyMap<string, string>;
    markedIds: ReadonlySet<string>;
}

interface DeriveArgs {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    userId: string;
    isDM: boolean;
    asHeroId?: string | null;
    dmUserIds?: DmIds;
    cellFeet: number;
}

const always = () => true;

const NO_IDS: ReadonlySet<string> = new Set();

const viewersOf = (list: BattleParticipant[]) =>
    list.map(viewpointOf).filter((v): v is Viewpoint => v !== null);

export const idOf = (p: BattleParticipant) => p.basicInfo.id;

const isLiveHero = (p: BattleParticipant) =>
    p.basicInfo.side === ParticipantSide.ALLY &&
    isActive(p) &&
    !isEscaped(p) &&
    isPlaced(p);

export const isOwnOnField = (p: BattleParticipant) =>
    p.basicInfo.side === ParticipantSide.ALLY &&
    p.combatStats.status !== CombatStatus.DEAD &&
    !isEscaped(p) &&
    isPlaced(p);

/** Heroes whose fog the DM can project in the player view. */
export const mazeViewHeroes = (
    participants: BattleParticipant[]
): BattleParticipant[] => participants.filter(isOwnOnField);

/** Whom the heroes `viewerIds` of one player take for somebody else; a player of both heroes of a pair is not deceived */
export function disguiseSeenBy(
    pairs: IllusionPair[],
    viewerIds: string[]
): DisguiseOf | undefined {
    const seen = pairs.filter(
        (p) => !(viewerIds.includes(p.a) && viewerIds.includes(p.b))
    );

    return seen.length === 0
        ? undefined
        : (targetId) =>
              viewerIds
                  .map((v) => disguiseFor(seen, v, targetId))
                  .find(Boolean);
}

/** Whether one of the heroes `own`, who see `cells` together, sees the place `at`: by eye or torch, and lit */
const seesPlace = (
    own: BattleParticipant[],
    cells: ReadonlySet<string>,
    grid: MazeGrid,
    scene: CanSeeScene,
    at: GridPoint
) =>
    own.some((o) => {
        const v = viewpointOf(o);

        return (
            !!v &&
            (seesParticipant(grid, cells, v.position, at) ||
                torchSees(grid, o, at)) &&
            canSee(o, at, scene)
        );
    });

/** What a player with the heroes `own` sees */
function sightOf(
    own: BattleParticipant[],
    participants: BattleParticipant[],
    grid: MazeGrid,
    litScene: CanSeeScene
) {
    const cells = unionVision(grid, viewersOf(own));

    const visibleIds = new Set(own.map(idOf));

    for (const p of participants) {
        if (visibleIds.has(idOf(p)) || !isPlaced(p) || isEscaped(p)) continue;

        const at = p.battleData.position;

        const scene = p.battleData.litUnseen
            ? { ...litScene, staticLit: () => true }
            : litScene;

        if (at && seesPlace(own, cells, grid, scene, at))
            visibleIds.add(idOf(p));
    }

    return { cells, visibleIds };
}

/** The heroes on the field by player; with none of them there, the party's other allies */
function partiesOf(
    participants: BattleParticipant[],
    userIds: readonly (string | null)[]
): BattleParticipant[][] {
    const onField = participants.filter(isOwnOnField);

    const parties = userIds
        .map((id) => onField.filter((p) => p.basicInfo.controlledBy === id))
        .filter((own) => own.length > 0);

    return parties.length ? parties : [onField];
}

/** The cells the players `userIds` see together */
export const partyCellsOf = (
    grid: MazeGrid,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[]
): ReadonlySet<string> =>
    unionVision(grid, viewersOf(partiesOf(participants, userIds).flat()));

/** Whom the players `userIds` see, each with their own heroes; with none of them on the field through the party's other allies there */
function partySees(
    map: BattleMapConfig,
    grid: MazeGrid,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[],
    cellFeet: number
): ReadonlySet<string> {
    const litScene = mazeLitScene(map, grid, participants, cellFeet);

    return new Set(
        partiesOf(participants, userIds).flatMap((own) => [
            ...sightOf(own, participants, grid, litScene).visibleIds,
        ])
    );
}

const spectatorSees = (
    participants: BattleParticipant[],
    seen: ReadonlySet<string>
): Set<string> =>
    new Set(
        participants
            .filter(
                (p) =>
                    isPlaced(p) &&
                    (isLiveHero(p) ||
                        (p.basicInfo.side !== ParticipantSide.ALLY &&
                            inPlay(p) &&
                            seen.has(idOf(p))))
            )
            .map(idOf)
    );

/** The server keeps the cell of an invisible enemy to itself: the lists still name it, the map has nowhere to draw it */
const withUnplaced = (
    visibleIds: ReadonlySet<string>,
    participants: BattleParticipant[]
): ReadonlySet<string> =>
    new Set([
        ...visibleIds,
        ...participants
            .filter(
                (p) =>
                    !isPlaced(p) &&
                    inPlay(p) &&
                    isUnseenInvisible(p, participants)
            )
            .map(idOf),
    ]);

/** The cells the players `userIds` see, by the rule that shows them the creatures */
export function mazeSeesCells(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[],
    cellFeet: number
): (cell: string) => boolean {
    const grid = mazeGridOf(map);

    if (!grid) return () => true;

    const litScene = mazeLitScene(map, grid, participants, cellFeet);

    const parties = partiesOf(participants, userIds).map((own) => ({
        own,
        cells: unionVision(grid, viewersOf(own)),
    }));

    return (key) => {
        const at = parseCellKey(key);

        return parties.some(({ own, cells }) =>
            seesPlace(own, cells, grid, litScene, at)
        );
    };
}

/** Whom none of the players `userIds` sees */
export function mazeUnseenIds(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[],
    cellFeet: number
): Set<string> {
    const grid = mazeGridOf(map);

    if (!grid) return new Set();

    const seen = partySees(map, grid, participants, userIds, cellFeet);

    return new Set(participants.map(idOf).filter((id) => !seen.has(id)));
}

export function deriveMazeView({
    map,
    participants,
    userId,
    isDM,
    asHeroId,
    dmUserIds = null,
    cellFeet,
}: DeriveArgs): MazeView | null {
    const grid = mazeGridOf(map);

    if (!grid) return null;

    const { maze } = grid;

    const pairs = illusionPairs(maze);

    const base = { mazeDark: maze.dark, partyCells: null, markedIds: NO_IDS };

    if (isDM && !asHeroId) {
        return {
            ...base,
            markedIds: new Set(pairs.flatMap((p) => [p.a, p.b])),
            role: 'dm',
            cells: null,
            partyCells: unionVision(
                grid,
                viewersOf(participants.filter(isMazeHero))
            ),
            visibleIds: new Set(participants.map(idOf)),
            ownIds: NO_IDS,
            showWalls: always,
            showTeleportLinks: true,
            showFog: true,
            showDormant: true,
            showExit: true,
            dark: false,
        };
    }

    const own = participants.filter(
        (p) =>
            (isDM
                ? idOf(p) === asHeroId
                : p.basicInfo.controlledBy === userId) && isOwnOnField(p)
    );

    if (own.length === 0) {
        return {
            ...base,
            role: 'spectator',
            cells: null,
            visibleIds: withUnplaced(
                spectatorSees(
                    participants,
                    partySees(
                        map,
                        grid,
                        participants,
                        playerIdsOf(participants, dmUserIds),
                        cellFeet
                    )
                ),
                participants
            ),
            ownIds: NO_IDS,
            showWalls: always,
            showTeleportLinks: false,
            showFog: false,
            showDormant: false,
            showExit: true,
            dark: false,
        };
    }

    const { cells, visibleIds } = sightOf(
        own,
        participants,
        grid,
        mazeLitScene(map, grid, participants, cellFeet)
    );

    const disguiseOf = disguiseSeenBy(pairs, own.map(idOf));

    return {
        ...base,
        role: 'player',
        cells,
        visibleIds: withUnplaced(visibleIds, participants),
        ownIds: new Set(own.map(idOf)),
        disguiseOf,
        ...(disguiseOf && {
            disguiseNames: renamesOf(participants, disguiseOf),
        }),
        showWalls: (edge) => edgeCells(edge).some((c) => cells.has(cellKey(c))),
        showTeleportLinks: false,
        showFog: true,
        showDormant: true,
        showExit: true,
        dark: maze.dark,
    };
}

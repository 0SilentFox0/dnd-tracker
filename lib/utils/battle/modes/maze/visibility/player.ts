import { illusionPairs } from './illusion';
import { type DisguiseOf, maskParticipantBy } from './illusion-mask';
import { disguiseSeenBy, idOf, isOwnOnField, partyCellsOf } from './view';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { mazeGridOf } from '@/lib/utils/battle/modes/maze/grid';
import type { ModeGuise } from '@/lib/utils/battle/modes/types';
import {
    renameAction,
    renameEffects,
    renamesOf,
} from '@/lib/utils/battle/view/rename';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    MazeConfig,
} from '@/types/battle/grid';

/** What a player may know of the maze: the exit and the teleports in sight of the party, no pairs and no illusion */
export function mazeForPlayer(
    map: BattleMapConfig,
    config: MazeConfig,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[]
): MazeConfig {
    const { illusionSwap: _illusion, exit, teleports, ...open } = config;

    const grid = mazeGridOf(map);

    const cells = grid && partyCellsOf(grid, participants, userIds);

    const inSight = (at: GridPoint) => !!cells?.has(cellKey(at));

    const seen = exit && inSight(exit) ? exit : null;

    return {
        ...open,
        exit: seen,
        exitUnseen: !!exit && !seen,
        teleports: [],
        runes: teleports.flat().filter(inSight),
    };
}

function disguised(
    p: BattleParticipant,
    disguiseOf: DisguiseOf,
    names: ReadonlyMap<string, string>
): BattleParticipant {
    const masked = maskParticipantBy(p, disguiseOf, names);

    const disguise = disguiseOf(idOf(p));

    if (!disguise) return masked;

    const { raceId: _raceId, ...abilities } = masked.abilities;

    return {
        ...masked,
        basicInfo: {
            ...masked.basicInfo,
            controlledBy: CONTROLLED_BY_DM,
            sourceType: ParticipantSourceType.UNIT,
            sourceId: disguise.unitId ?? '',
        },
        abilities: { ...abilities, race: '', level: 1 },
        battleData: {
            ...masked.battleData,
            attacks: [],
            resolvedAbilities: [],
        },
    };
}

/** The heroes an illusion shows to the player `userId` as enemies */
export function mazeGuise(
    config: MazeConfig,
    participants: BattleParticipant[],
    userId: string
): ModeGuise | null {
    const own = participants.filter(
        (p) => p.basicInfo.controlledBy === userId && isOwnOnField(p)
    );

    const disguiseOf = disguiseSeenBy(illusionPairs(config), own.map(idOf));

    if (!disguiseOf) return null;

    const ids = new Set(
        participants.map(idOf).filter((id) => disguiseOf(id) !== undefined)
    );

    if (!ids.size) return null;

    const names = renamesOf(participants, disguiseOf);

    return {
        ids,
        participant: (p) => disguised(p, disguiseOf, names),
        effects: (list) => [...renameEffects(list, disguiseOf, names)],
        action: (e) => renameAction(e, disguiseOf, names),
    };
}

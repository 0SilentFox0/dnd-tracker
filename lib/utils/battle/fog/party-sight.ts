import {
    type FogContext,
    type FogSight,
    fogSightOfPlayers,
} from './participant-visibility';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    cellKey,
    gridOf,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import { modeSeesCells, modeUnseenIds } from '@/lib/utils/battle/modes/engine';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import { canSee } from '@/lib/utils/battle/vision/can-see';
import { lightEmitters } from '@/lib/utils/battle/vision/emitters';
import { isUnseenInvisible } from '@/lib/utils/battle/vision/invisible';
import { lightAt, type LightSource } from '@/lib/utils/battle/vision/light';
import { lightHiddenIds } from '@/lib/utils/battle/vision/light-hidden';
import {
    lightSourcesOf,
    sightEnvOf,
} from '@/lib/utils/battle/vision/light-sources';
import { isDimmed } from '@/lib/utils/battle/vision/lit-sees';
import {
    playerIdsOf,
    sidesOf,
    standsOnMap,
} from '@/lib/utils/battle/vision/lookers';
import {
    opaqueCellsOf,
    sightLineClear,
} from '@/lib/utils/battle/vision/shadowcast';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

type SeesCell = (cell: string) => boolean;

export interface PartySight extends FogSight {
    /** Those the players see in the light of a carrier among `hiddenIds` alone */
    litUnseenIds: ReadonlySet<string>;
    /** Whether every rule that can hide a creature's place shows the cell: the fog, the walls of a map mode, the dark; null when none is in force */
    seesCell: SeesCell | null;
}

const NOBODY: ReadonlySet<string> = new Set();

function darkSight(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    userIds: readonly string[],
    cellFeet: number
): SeesCell | null {
    if (!isDimmed(map)) return null;

    const sides = sidesOf(participants, userIds);

    const eyes = participants.flatMap((p) => {
        const from = p.battleData.position;

        return from &&
            standsOnMap(p) &&
            (userIds.includes(p.basicInfo.controlledBy) ||
                sides.has(p.basicInfo.side))
            ? [{ viewer: p, from }]
            : [];
    });

    const env = sightEnvOf(map, participants, cellFeet);

    const opaque = opaqueCellsOf(map);

    return (key) => {
        const cell = parseCellKey(key);

        return eyes.some(({ viewer, from }) =>
            canSee(viewer, cell, {
                ...env,
                inView: (at) => sightLineClear(map, from, at, opaque),
                staticLit: () => false,
            })
        );
    };
}

/** A cell is seen only if each rule in force says so */
function everyRule(rules: (SeesCell | null)[]): SeesCell | null {
    const inForce = rules.filter((rule): rule is SeesCell => !!rule);

    if (!inForce.length) return null;

    // a zone asks of the same cell more than once, and an answer costs a line of sight per eye
    const known = new Map<string, boolean>();

    return (key) => {
        const answer = known.get(key) ?? inForce.every((rule) => rule(key));

        known.set(key, answer);

        return answer;
    };
}

function litByUnseen(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    hiddenIds: ReadonlySet<string>,
    cellFeet: number
): ReadonlySet<string> {
    if (map.ambientLight !== 'darkness' || !hiddenIds.size) return NOBODY;

    const [unseen, seen] = [true, false].map((hides) =>
        participants.filter((p) => hiddenIds.has(p.basicInfo.id) === hides)
    );

    const hidden = lightEmitters(unseen, map);

    if (!hidden.length) return NOBODY;

    const shown = lightSourcesOf(map, seen);

    const lit = (sources: LightSource[], cell: GridPoint) =>
        lightAt(map, sources, cellKey(cell), cellFeet).level !== 'darkness';

    return new Set(
        participants
            .filter(
                (p) =>
                    // without a map mode the allies are known in any light
                    (hasMapMode(map) ||
                        p.basicInfo.side !== ParticipantSide.ALLY) &&
                    p.battleData.position &&
                    !hiddenIds.has(p.basicInfo.id) &&
                    cellsOf(p, gridOf(map)).some(
                        (cell) => lit(hidden, cell) && !lit(shown, cell)
                    )
            )
            .map((p) => p.basicInfo.id)
    );
}

/** What the players see together, by the rules their clients draw with: fog, darkness, map mode, invisibility. The server sends them no place of `hiddenIds`; with nobody of the party standing the fog, the dark and a mode hide every enemy. */
export function partySightOf(
    ctx: FogContext,
    participants: BattleParticipant[]
): PartySight {
    const {
        hiddenIds: fogged,
        visible,
        mode,
    } = fogSightOfPlayers(ctx, participants);

    const { map, dmUserIds, cellFeet } = ctx;

    const hiddenIds = new Set(fogged);

    if (!map)
        return {
            hiddenIds,
            litUnseenIds: NOBODY,
            seesCell: null,
            visible,
            mode,
        };

    const userIds = playerIdsOf(participants, dmUserIds);

    const inDark = lightHiddenIds(
        map,
        participants,
        {
            userIds,
            shareAllies: true,
            dmUserIds,
        },
        cellFeet
    );

    const unseen = modeUnseenIds(map, participants, userIds, cellFeet);

    for (const p of participants) {
        const { id, side, controlledBy } = p.basicInfo;

        if (
            userIds.includes(controlledBy) ||
            !p.battleData.position ||
            hiddenIds.has(id)
        )
            continue;

        // only the walls and the dark of a map mode hide an ally, and never one that is invisible
        const hides =
            side === ParticipantSide.ALLY
                ? unseen.has(id) && !isUnseenInvisible(p, participants)
                : inDark.has(id) ||
                  unseen.has(id) ||
                  isUnseenInvisible(p, participants);

        if (hides) hiddenIds.add(id);
    }

    return {
        hiddenIds,
        litUnseenIds: litByUnseen(map, participants, hiddenIds, cellFeet),
        seesCell: everyRule([
            visible && ((key) => visible.has(key)),
            modeSeesCells(map, participants, userIds, cellFeet) ??
                darkSight(map, participants, userIds, cellFeet),
        ]),
        visible,
        mode,
    };
}

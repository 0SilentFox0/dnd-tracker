import { EffectMarker } from '@/lib/constants/battle';
import { isEscaped } from '@/lib/utils/abilities/engine/core/participants';
import type { ResolvedSensor } from '@/lib/utils/battle/fog/sensors';
import {
    cellDistance,
    cellKey,
    gridOf,
} from '@/lib/utils/battle/grid/geometry';
import { centreCell } from '@/lib/utils/battle/grid/map/scene';
import { cellsOf, isFallen } from '@/lib/utils/battle/grid/occupancy';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import {
    type DmIds,
    isDmOwner,
} from '@/lib/utils/battle/participant/control/control-ownership';
import { isOffMap } from '@/lib/utils/battle/participant/presence/off-map';
import {
    hasIllusions,
    illusoryCellsFor,
} from '@/lib/utils/battle/vision/illusion';
import {
    type Eyes,
    sidesOf,
    standsOnMap,
} from '@/lib/utils/battle/vision/lookers';
import {
    visibleFrom,
    visibleFromMany,
} from '@/lib/utils/battle/vision/shadowcast';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    FogMode,
    RevealedRun,
} from '@/types/battle/grid';

export interface FogViewResult {
    visible: ReadonlySet<string>;
    explored: ReadonlySet<string>;
    visibleIds: ReadonlySet<string>;
}

interface FogViewInput {
    map: BattleMapConfig;
    participants: readonly BattleParticipant[];
    mode: FogMode;
    isDM: boolean;
    revealed: readonly RevealedRun[];
    radius: number;
    explored?: ReadonlySet<string>;
    tileBlocksSight?: ReadonlySet<string>;
    sensors?: readonly ResolvedSensor[];
    cellFeet: number;
}

export const fogView = ({
    viewerId,
    shareAllies,
    ...input
}: FogViewInput & {
    viewerId: string | null;
    shareAllies?: boolean;
}): FogViewResult =>
    fogViewOfAny({
        ...input,
        userIds: [viewerId],
        sides: shareAllies
            ? sidesOf(input.participants, [viewerId])
            : new Set(),
        dmUserIds: null,
    });

type SeenByInput = Pick<
    FogViewInput,
    'map' | 'participants' | 'radius' | 'tileBlocksSight' | 'cellFeet'
> &
    Pick<Eyes, 'sides'>;

/** An illusion zone hides nothing from whoever sees through it, so then each viewer looks apart */
function seenBy(
    viewers: BattleParticipant[],
    { map, participants, sides, radius, tileBlocksSight, cellFeet }: SeenByInput
): Iterable<string> {
    const grid = gridOf(map);

    if (!hasIllusions(map))
        return visibleFromMany(
            map,
            viewers.map((p) => centreCell(p, grid)),
            radius,
            tileBlocksSight
        );

    return viewers.flatMap((p) => [
        ...visibleFromMany(
            map,
            [centreCell(p, grid)],
            radius,
            tileBlocksSight,
            illusoryCellsFor(map, p, [...participants], {
                bySide: sides.size > 0,
                cellFeet,
            })
        ),
    ]);
}

/** What at least one of `userIds` or of `sides` sees. One pass for all of them: allies share the same tokens. */
export function fogViewOfAny({
    map,
    participants,
    mode,
    userIds,
    sides,
    dmUserIds,
    isDM,
    revealed,
    radius,
    explored = new Set<string>(),
    tileBlocksSight,
    sensors = [],
    cellFeet,
}: FogViewInput & Eyes & { dmUserIds: DmIds }): FogViewResult {
    const visible = new Set<string>();

    const grid = gridOf(map);

    const bypass = isDM || hasMapMode(map) || mode === 'off';

    const isOwn = (p: BattleParticipant) =>
        userIds.includes(p.basicInfo.controlledBy);

    if (bypass) {
        for (let y = 0; y < map.rows; y++)
            for (let x = 0; x < map.cols; x++) visible.add(cellKey({ x, y }));
    } else if (mode === 'reveal') {
        for (const [y, start, end] of revealed)
            for (let x = start; x < end; x++) visible.add(cellKey({ x, y }));
    } else {
        const viewers = participants.filter(
            (p) => standsOnMap(p) && (isOwn(p) || sides.has(p.basicInfo.side))
        );

        for (const cell of seenBy(viewers, {
            map,
            participants,
            sides,
            radius,
            tileBlocksSight,
            cellFeet,
        }))
            visible.add(cell);
    }

    const sensed = new Set<string>();

    if (!bypass && sensors.length) {
        const mine = sensors.filter(
            (s) =>
                userIds.includes(s.owner) ||
                (!isDmOwner(s.owner, dmUserIds) && sides.has(s.side))
        );

        for (const { sensor, centre } of mine) {
            if (sensor.kind === 'sight')
                for (const cell of visibleFrom(
                    map,
                    centre,
                    sensor.radius,
                    tileBlocksSight
                ))
                    visible.add(cell);
            else
                for (const id of sensor.tokenIds ?? []) {
                    const position = participants.find(
                        (p) => p.basicInfo.id === id
                    )?.battleData.position;

                    if (
                        position &&
                        cellDistance(centre, position, grid) <= sensor.radius
                    )
                        sensed.add(id);
                }
        }
    }

    const visibleIds = new Set<string>();

    for (const participant of participants) {
        const { basicInfo, battleData } = participant;

        if (bypass) {
            visibleIds.add(basicInfo.id);
            continue;
        }

        if (
            battleData.reserved ||
            isEscaped(participant) ||
            isFallen(participant) ||
            (isOffMap(participant) && !isOwn(participant))
        )
            continue;

        const own = isOwn(participant);

        const position = battleData.position;

        const hidden = (battleData.activeEffects ?? []).some((effect) =>
            effect.effects.some((item) => item.type === EffectMarker.HIDDEN)
        );

        if (
            (own && position) ||
            (!hidden &&
                position &&
                (sensed.has(basicInfo.id) ||
                    cellsOf(participant, grid).some((cell) =>
                        visible.has(cellKey(cell))
                    )))
        )
            visibleIds.add(basicInfo.id);
    }

    const exploredCells = new Set(explored);

    for (const cell of visible) exploredCells.add(cell);

    return { visible, explored: exploredCells, visibleIds };
}

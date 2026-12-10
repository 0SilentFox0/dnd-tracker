import { TARGETING_BOUNDS } from '@/lib/constants/spells';
import { joinLines, textRef } from '@/lib/i18n/text-ref';
import { cellsAdjacentOnMap } from '@/lib/utils/battle/grid/adjacency';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import {
    cellDistance,
    cellsByRing,
    footprint,
    footprintDistance,
} from '@/lib/utils/battle/grid/geometry';
import { footprintSizeOf } from '@/lib/utils/battle/grid/occupancy';
import {
    cellsOf,
    fits,
    isOnMap,
    nearestStandable,
    occupiedBy,
} from '@/lib/utils/battle/grid/occupancy';
import { templateCells } from '@/lib/utils/battle/grid/template';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { canInteract } from '@/lib/utils/battle/participant/off-map';
import { targetingNumber } from '@/lib/utils/battle/spell/targeting/values';
import {
    teleportBlocked,
    type TeleportGate,
} from '@/lib/utils/battle/spell/zone-teleport';
import type { Ruleset } from '@/lib/utils/rules';
import type { SpellTargeting } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export function adjacentFreeCell(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    target: BattleParticipant
): GridPoint | null {
    const targetAnchor = target.battleData.position;

    const from = mover.battleData.position;

    if (!targetAnchor || !from) return null;

    const grid = gridOf(map);

    const size = footprintSizeOf(mover, grid);

    const blocked = occupiedBy(
        participants,
        (p) => p.basicInfo.id !== mover.basicInfo.id,
        grid
    );

    const targetCells = cellsOf(target, grid);

    const near: GridPoint[] = [];

    const reach = size + footprintSizeOf(target, grid);

    for (const a of cellsByRing(map, targetAnchor, grid)) {
        if (cellDistance(a, targetAnchor, grid) > reach) break;

        if (
            fits(map, a, size, blocked) &&
            cellsAdjacentOnMap(map, footprint(a, size, grid), targetCells)
        )
            near.push(a);
    }

    const away = (a: GridPoint) =>
        footprintDistance([a], [from], grid) * 1000 +
        (a.x - from.x) ** 2 +
        (a.y - from.y) ** 2;

    return near.reduce<GridPoint | null>(
        (best, a) => (!best || away(a) < away(best) ? a : best),
        null
    );
}

export function moveAdjacent(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    moverId: string,
    targetId: string
): { participants: BattleParticipant[]; message: LogLine } {
    const mover = participants.find((p) => p.basicInfo.id === moverId);

    const target = participants.find((p) => p.basicInfo.id === targetId);

    if (!mover || !target) return { participants, message: '' };

    if (!map || !isOnMap(mover) || !isOnMap(target))
        return {
            participants,
            message: textRef('battleLog.spellFx.moveSelfNoMap', {
                mover: mover.basicInfo.name,
                target: target.basicInfo.name,
            }),
        };

    const cell = adjacentFreeCell(map, participants, mover, target);

    if (!cell)
        return {
            participants,
            message: textRef('battleLog.spellFx.moveSelfNoCell', {
                mover: mover.basicInfo.name,
                target: target.basicInfo.name,
            }),
        };

    const moved = {
        ...mover,
        battleData: { ...mover.battleData, position: cell },
    };

    return {
        participants: participants.map((p) => (p === mover ? moved : p)),
        message: textRef('battleLog.spellFx.moveSelf', {
            mover: mover.basicInfo.name,
            target: target.basicInfo.name,
        }),
    };
}

export function moveToAimEnd(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    moverId: string,
    aim: GridPoint | undefined,
    targeting: SpellTargeting,
    rules: Ruleset
): { participants: BattleParticipant[]; message: LogLine } {
    const mover = participants.find((p) => p.basicInfo.id === moverId);

    if (!mover) return { participants, message: '' };

    const noCell = {
        participants,
        message: textRef('battleLog.spellFx.moveSelfNoCell', {
            mover: mover.basicInfo.name,
            target: '',
        }),
    };

    if (!map || !aim || !isOnMap(mover) || targeting.kind !== 'template')
        return noCell;

    const grid = gridOf(map);

    const origin = cellsOf(mover, grid);

    const end = templateCells(
        map,
        {
            ...targeting,
            size: targetingNumber(
                targeting.size,
                mover,
                TARGETING_BOUNDS.size
            ),
        },
        origin,
        aim,
        rules
    )
        .map((k) => {
            const [x, y] = k.split(',').map(Number);

            return { x, y };
        })
        .reduce<GridPoint | null>(
            (far, c) =>
                !far ||
                footprintDistance(origin, [c], grid) >
                    footprintDistance(origin, [far], grid)
                    ? c
                    : far,
            null
        );

    const cell = end && nearestStandable(map, participants, mover, end);

    if (!cell) return noCell;

    return {
        participants: participants.map((p) =>
            p === mover
                ? { ...p, battleData: { ...p.battleData, position: cell } }
                : p
        ),
        message: textRef('battleLog.spellFx.teleport', {
            mover: mover.basicInfo.name,
        }),
    };
}

export function teleportTo(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    moverId: string,
    cell: GridPoint | undefined,
    opts: { maxCells?: number; passengerId?: string; gate?: TeleportGate } = {}
): { participants: BattleParticipant[]; message: LogLine } {
    const mover = participants.find((p) => p.basicInfo.id === moverId);

    if (!mover) return { participants, message: '' };

    const grid = gridOf(map);

    const from = mover.battleData.position;

    const tooFar =
        opts.maxCells !== undefined &&
        !!cell &&
        !!from &&
        cellDistance(from, cell, grid) > opts.maxCells;

    const blocked = occupiedBy(
        participants,
        (p) => p.basicInfo.id !== moverId,
        grid
    );

    if (
        !map ||
        !cell ||
        !isOnMap(mover) ||
        tooFar ||
        !fits(map, cell, footprintSizeOf(mover, grid), blocked)
    )
        return {
            participants,
            message: textRef('battleLog.spellFx.teleportBlocked', {
                mover: mover.basicInfo.name,
            }),
        };

    const ward = teleportBlocked(map, participants, mover, from, cell, opts.gate);

    if (ward.blocked)
        return {
            participants: ward.participants,
            message: joinLines(ward.lines, ' '),
        };

    const passenger = opts.passengerId
        ? participants.find((p) => p.basicInfo.id === opts.passengerId)
        : undefined;

    const carried =
        passenger && passengerAdjacent(map, mover, passenger, grid)
            ? passenger
            : undefined;

    const movedMover = {
        ...mover,
        battleData: { ...mover.battleData, position: cell },
    };

    let next = participants.map((p) => (p === mover ? movedMover : p));

    const messages: LogLine[] = [
        textRef('battleLog.spellFx.teleport', { mover: mover.basicInfo.name }),
    ];

    if (carried) {
        const landing = adjacentFreeCell(map, next, carried, movedMover);

        if (landing) {
            next = next.map((p) =>
                p.basicInfo.id === carried.basicInfo.id
                    ? { ...p, battleData: { ...p.battleData, position: landing } }
                    : p
            );
            messages.push(
                textRef('battleLog.spellFx.teleportPassenger', {
                    mover: mover.basicInfo.name,
                    passenger: carried.basicInfo.name,
                })
            );
        }
    } else if (opts.passengerId) {
        messages.push(
            textRef('battleLog.spellFx.teleportNoPassenger', {
                mover: mover.basicInfo.name,
            })
        );
    }

    return { participants: next, message: joinLines(messages, ' ') };
}

export function passengerAdjacent(
    map: BattleMapConfig,
    mover: BattleParticipant,
    passenger: BattleParticipant,
    grid: ReturnType<typeof gridOf>
): boolean {
    if (!isOnMap(passenger) || passenger.basicInfo.id === mover.basicInfo.id)
        return false;

    return cellsAdjacentOnMap(
        map,
        cellsOf(mover, grid),
        cellsOf(passenger, grid)
    );
}

export function passengerCandidates(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    caster: BattleParticipant
): BattleParticipant[] {
    if (!map || !isOnMap(caster)) return [];

    const grid = gridOf(map);

    return participants.filter(
        (p) =>
            canInteract(caster, p) &&
            !isHostile(map, caster, p) &&
            passengerAdjacent(map, caster, p, grid)
    );
}

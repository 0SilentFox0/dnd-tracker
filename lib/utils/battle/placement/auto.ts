import { startCellError } from './cell';
import type { StartSlot } from './slots';

import { ParticipantSide } from '@/lib/constants/battle';
import { cellKey, footprint, impassableSet } from '@/lib/utils/battle/grid';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

function zoneCells(map: BattleMapConfig, side: ParticipantSide): GridPoint[] {
    const rects = map.startZones?.[side] ?? [];

    const cells: GridPoint[] = [];

    const seen = new Set<string>();

    for (const r of rects) {
        for (let y = Math.max(0, r.y); y < Math.min(map.rows, r.y + r.h); y++) {
            for (let x = Math.max(0, r.x); x < Math.min(map.cols, r.x + r.w); x++) {
                const key = `${x}:${y}`;

                if (!seen.has(key)) {
                    seen.add(key);
                    cells.push({ x, y });
                }
            }
        }
    }

    return cells.sort((a, b) => a.y - b.y || a.x - b.x);
}

function bandCells(map: BattleMapConfig, side: ParticipantSide, width: number): GridPoint[] {
    const cells: GridPoint[] = [];

    for (let y = 0; y < map.rows; y++) {
        for (let k = 0; k < width; k++) {
            const x = side === ParticipantSide.ALLY ? k : map.cols - 1 - k;

            cells.push({ x, y });
        }
    }

    return cells.sort((a, b) => a.y - b.y || a.x - b.x);
}

export function autoPlaceStarts(
    map: BattleMapConfig,
    slots: StartSlot[],
    current: Record<string, GridPoint | null>,
    sizeOf: (slot: StartSlot) => number
): Record<string, GridPoint> {
    const grid = map.gridType ?? 'square';

    const taken = new Set<string>();

    for (const slot of slots) {
        const at = current[slot.key];

        if (at) {
            for (const c of footprint(at, sizeOf(slot), grid)) taken.add(cellKey(c));
        }
    }

    const pending = slots.filter((s) => !s.reserved && !current[s.key]);

    const out: Record<string, GridPoint> = {};

    const blocked = impassableSet(map);

    const cache = new Map<string, GridPoint[]>();

    const cached = (key: string, build: () => GridPoint[]) => {
        let cells = cache.get(key);

        if (!cells) cache.set(key, (cells = build()));

        return cells;
    };

    const candidatesFor = (side: ParticipantSide, wanted: number) => {
        if ((map.startZones?.[side] ?? []).length > 0) {
            return cached(`zone:${side}`, () => zoneCells(map, side));
        }

        let width = 1;

        while (width < map.cols && width * map.rows < wanted) width++;

        return cached(`band:${side}:${width}`, () => bandCells(map, side, width));
    };

    for (const slot of pending) {
        const size = sizeOf(slot);

        const wanted = pending.filter((s) => s.side === slot.side).length * size * size;

        const cells = candidatesFor(slot.side, wanted);

        let spot = cells.find(
            (to) => startCellError(map, { size, to, taken, blocked }) === null
        );

        if (!spot && !(map.startZones?.[slot.side] ?? []).length) {
            spot = cached(`band:${slot.side}:${map.cols}`, () => bandCells(map, slot.side, map.cols)).find(
                (to) => startCellError(map, { size, to, taken, blocked }) === null
            );
        }

        if (!spot) continue;

        out[slot.key] = spot;
        for (const c of footprint(spot, size, grid)) taken.add(cellKey(c));
    }

    return out;
}

'use client';

import { useCallback, useMemo, useState } from 'react';

import type { useBattleParticipants } from './useBattleParticipants';

import { cellKey, footprint } from '@/lib/utils/battle/grid';
import {
    autoPlaceStarts,
    startCellError,
    startsBySlot,
    type StartSlot,
    startSlotsOf,
} from '@/lib/utils/battle/placement';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

const NO_ZONES = { ally: [], enemy: [] };

function writeStarts(
    list: BattlePreparationParticipant[],
    changes: Record<string, GridPoint | null>,
    slots: StartSlot[]
): BattlePreparationParticipant[] {
    const bySlot = new Map(slots.map((s) => [s.key, s]));

    return list.map((entry) => {
        const mine = Object.entries(changes).flatMap(([key, point]) => {
            const s = bySlot.get(key);

            return s && s.id === entry.id && s.type === entry.type
                ? [{ index: s.index, point }]
                : [];
        });

        if (mine.length === 0) return entry;

        const starts = [...(entry.starts ?? [])];

        for (const { index, point } of mine) {
            while (starts.length <= index) starts.push(null);

            starts[index] = point;
        }

        while (starts.length > 0 && starts[starts.length - 1] === null)
            starts.pop();

        const { starts: _old, ...rest } = entry;

        return starts.length > 0 ? { ...rest, starts } : rest;
    });
}

export function useBattlePlacement({
    participants,
    map,
    sizeOf,
}: {
    participants: Pick<ReturnType<typeof useBattleParticipants>, 'list' | 'setList'>;
    map: BattleMapConfig | null;
    sizeOf: (slot: StartSlot) => number;
}) {
    const { list, setList } = participants;

    const [selected, setSelected] = useState<string | null>(null);

    const allSlots = useMemo(() => startSlotsOf(list), [list]);

    const slots = useMemo(() => allSlots.filter((s) => !s.reserved), [allSlots]);

    const { positions, outOfMap } = useMemo(() => {
        const all = startsBySlot(list);

        const grid = map?.gridType ?? 'square';

        const taken = new Set<string>();

        const out: Record<string, GridPoint | null> = {};

        let invalid = 0;

        for (const s of slots) {
            const at = all[s.key] ?? null;

            const ok =
                !!at &&
                (!map ||
                    startCellError(map, { size: sizeOf(s), to: at, taken }) ===
                        null);

            if (at && !ok) invalid++;

            out[s.key] = ok ? at : null;

            if (ok)
                for (const c of footprint(at, sizeOf(s), grid))
                    taken.add(cellKey(c));
        }

        return { positions: out, outOfMap: invalid };
    }, [list, slots, map, sizeOf]);

    const unplaced = useMemo(
        () => slots.filter((s) => !positions[s.key]),
        [slots, positions]
    );

    const grid = map?.gridType ?? 'square';

    const takenExcept = useCallback(
        (key: string | null) => {
            const taken = new Set<string>();

            for (const s of slots) {
                const at = positions[s.key];

                if (!at || s.key === key) continue;

                for (const c of footprint(at, sizeOf(s), grid))
                    taken.add(cellKey(c));
            }

            return taken;
        },
        [slots, positions, sizeOf, grid]
    );

    const put = useCallback(
        (key: string, to: GridPoint): boolean => {
            const slot = slots.find((s) => s.key === key);

            if (!slot || !map) return false;

            const error = startCellError(map, {
                size: sizeOf(slot),
                to,
                taken: takenExcept(key),
            });

            if (error) return false;

            setList((prev) => writeStarts(prev, { [key]: to }, allSlots));

            return true;
        },
        [slots, allSlots, map, sizeOf, takenExcept, setList]
    );

    const place = useCallback(
        (to: GridPoint) => {
            if (selected && put(selected, to)) setSelected(null);
        },
        [selected, put]
    );

    const move = useCallback((key: string, to: GridPoint) => void put(key, to), [put]);

    const clear = useCallback(
        (key?: string) =>
            setList((prev) => {
                if (key) return writeStarts(prev, { [key]: null }, allSlots);

                return prev.map(({ starts: _starts, ...rest }) => rest);
            }),
        [allSlots, setList]
    );

    const autoPlace = useCallback(() => {
        if (!map) return;

        const out = autoPlaceStarts(map, slots, positions, sizeOf);

        setList((prev) => writeStarts(prev, out, allSlots));
    }, [map, slots, positions, sizeOf, allSlots, setList]);

    const zones = map?.startZones ?? NO_ZONES;

    const hint = useCallback(
        (cell: GridPoint, key: string): 'ok' | 'outside-zone' => {
            const side = slots.find((s) => s.key === key)?.side;

            const rects = side ? zones[side] : [];

            if (rects.length === 0) return 'ok';

            return rects.some(
                (r) =>
                    cell.x >= r.x &&
                    cell.x < r.x + r.w &&
                    cell.y >= r.y &&
                    cell.y < r.y + r.h
            )
                ? 'ok'
                : 'outside-zone';
        },
        [slots, zones]
    );

    return {
        slots,
        positions,
        unplaced,
        outOfMap,
        selected,
        select: setSelected,
        place,
        move,
        clear,
        autoPlace,
        zones,
        hint,
    };
}

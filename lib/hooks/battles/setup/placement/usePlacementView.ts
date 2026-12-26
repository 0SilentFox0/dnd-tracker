'use client';

import { useMemo } from 'react';

import type { useBattlePlacement } from './useBattlePlacement';
import type { usePlacementInput } from './usePlacementInput';
import type { usePlacementZones } from './usePlacementZones';

import { cellKey } from '@/lib/utils/battle/grid';
import type {
    BattleMapConfig,
    BattleMapMark,
    BattleMapView,
} from '@/types/battle/grid';

interface Params {
    placement: Pick<
        ReturnType<typeof useBattlePlacement>,
        'selected' | 'positions' | 'hint'
    >;
    input: ReturnType<typeof usePlacementInput>;
    zones: ReturnType<typeof usePlacementZones>;
    startZones: BattleMapConfig['startZones'];
}

/** What the placement map shows and does: it either places tokens or draws the start zones. */
export function usePlacementView({
    placement,
    input,
    zones,
    startZones,
}: Params) {
    const { selected, positions } = placement;

    const zoning = zones.mode !== 'off';

    const zoneKeys = zones.keyboard;

    const { cursor } = input;

    const hint = cursor && selected ? placement.hint(cursor, selected) : null;

    const selectedAt = selected ? positions[selected] : null;

    // a move mark plus currentId makes the map treat the token as movable: drag it, drop lands in onCellClick
    const view = useMemo<BattleMapView>(() => {
        if (zoning) {
            const marks = new Map<string, BattleMapMark>();

            if (zoneKeys.cursor) marks.set(cellKey(zoneKeys.cursor), 'move');

            if (zoneKeys.anchor) marks.set(cellKey(zoneKeys.anchor), 'pick');

            return { zones: startZones, hideHud: true, marks };
        }

        const at = cursor ?? selectedAt;

        if (!selected || !at)
            return { selectedId: selected, zones: startZones, hideHud: true };

        const mark: BattleMapMark = selectedAt
            ? hint === 'outside-zone'
                ? 'move-danger'
                : 'move'
            : 'pick';

        return {
            selectedId: selected,
            currentId: selectedAt ? selected : null,
            marks: new Map([[cellKey(at), mark]]),
            zones: startZones,
            hideHud: true,
        };
    }, [zoning, selected, selectedAt, cursor, hint, startZones, zoneKeys]);

    const actions = useMemo(
        () =>
            zoning
                ? { onStroke: zones.paint }
                : {
                      onCellClick: input.map.placeAt,
                      onTokenClick: input.map.tokenClick,
                      onCellHover: input.map.hover,
                  },
        [
            zoning,
            zones.paint,
            input.map.placeAt,
            input.map.tokenClick,
            input.map.hover,
        ]
    );

    const wrapper = useMemo(
        () => (zoning ? { onKeyDown: zoneKeys.onKeyDown } : input.wrapper),
        [zoning, zoneKeys.onKeyDown, input.wrapper]
    );

    return { zoning, hint, view, actions, wrapper };
}

'use client';

import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { battleMapKeys } from './keys';
import { announceMapLibraryChange } from './mapLibrarySync';

import { createBattleMap, deleteBattleMap } from '@/lib/api/battle-maps';
import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';
import type { BattleMapInput, BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { battleMapToLibraryInput } from '@/lib/utils/battle/grid';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import type { TerrainOwnerRef } from '@/types/terrain';

/** Creates the library map lazily on the first terrain save and hands the editor a fresh save base. */
export function useGeneratedTerrainSetup(campaignId: string, dims: MapDims, name: string) {
    const queryClient = useQueryClient();

    const created = useRef<{ id: string; version: number } | null>(null);

    const header = {
        cols: dims.cols,
        rows: dims.rows,
        gridType: dims.gridType ?? 'square',
        background: null,
        plainGrid: true,
        opacity: DEFAULT_BATTLE_MAP.opacity,
    } as const;

    const refresh = () => {
        void queryClient.invalidateQueries({ queryKey: battleMapKeys.list(campaignId) });
        announceMapLibraryChange(campaignId);
    };

    const ensureOwner = async (): Promise<TerrainOwnerRef> => {
        if (!created.current) {
            const brief = await createBattleMap(campaignId, battleMapToLibraryInput(header, name));

            created.current = { id: brief.id, version: brief.version };
            refresh();
        }

        return { kind: 'battle', campaignId, mapId: created.current.id };
    };

    const saveBase = (): BattleMapSaveInput | undefined =>
        created.current
            ? {
                  name,
                  map: header as BattleMapInput['map'],
                  walls: [],
                  bars: [],
                  expectedVersion: created.current.version,
              }
            : undefined;

    /** An abandoned editor must not leave an empty map behind. */
    const discard = async () => {
        const map = created.current;

        created.current = null;

        if (map) await deleteBattleMap(campaignId, map.id).catch(() => undefined);

        refresh();
    };

    return {
        ensureOwner,
        saveBase,
        discard,
        mapId: () => created.current?.id ?? null,
    };
}

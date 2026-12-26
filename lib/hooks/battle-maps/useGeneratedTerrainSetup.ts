'use client';

import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { battleMapKeys } from './keys';
import { useFreshMapSaveBase } from './useFreshMapSaveBase';

import { createBattleMap, deleteBattleMap } from '@/lib/api/battle-maps';
import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';
import { announceMapLibraryChange } from '@/lib/hooks/battle-maps/library/sync';
import type { BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';
import { battleMapToLibraryInput } from '@/lib/utils/battle/grid';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import type { TerrainOwnerRef } from '@/types/maps/terrain';

/** Creates the library map lazily on the first terrain save and hands the editor a fresh save base. */
export function useGeneratedTerrainSetup(campaignId: string, dims: MapDims, name: string) {
    const queryClient = useQueryClient();

    const freshBase = useFreshMapSaveBase(campaignId);

    const created = useRef<{ id: string } | null>(null);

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

            created.current = { id: brief.id };
            refresh();
        }

        return { kind: 'battle', campaignId, mapId: created.current.id };
    };

    const saveBase = async (): Promise<BattleMapSaveInput | undefined> =>
        created.current ? freshBase(created.current.id, name) : undefined;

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

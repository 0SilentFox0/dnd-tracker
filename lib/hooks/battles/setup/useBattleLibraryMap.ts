'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { useBattleMaps, useMapLibrarySync } from '@/lib/hooks/battle-maps';
import { useImportCatalogMap } from '@/lib/hooks/battle-maps/library/useImportCatalogMap';
import { useMapLibraryEnabled } from '@/lib/hooks/campaigns';
import { useConfirm } from '@/lib/hooks/common';
import { battleMapMaxSide } from '@/lib/utils/battle/map-storage/limits';
import type { UvttImport } from '@/lib/utils/battle/uvtt/parse';
import type { BattleMapRef } from '@/types/battle/grid';
import type { MapCatalogEntry } from '@/types/maps/map-catalog';

interface LibraryMapOptions {
    linked?: BattleMapRef | null;
    isEdit?: boolean;
    status?: string;
    hadMap?: boolean;
}

export function useBattleLibraryMap(
    campaignId: string,
    { linked, isEdit = false, status, hadMap = false }: LibraryMapOptions = {}
) {
    const t = useTranslations('battleSetup.library');

    const confirm = useConfirm();

    const enabled = useMapLibraryEnabled(campaignId);

    const query = useBattleMaps(campaignId, enabled || !!linked);

    useMapLibrarySync(campaignId, enabled || !!linked);

    const catalogImport = useImportCatalogMap(campaignId);

    const [choice, setChoice] = useState<string | null | undefined>(undefined);

    const [catalogOpen, setCatalogOpen] = useState(false);

    const maps = query.data ?? [];

    const linkedId = isEdit ? (linked?.mapId ?? null) : null;

    const locked = isEdit && status !== undefined && status !== 'prepared';

    const selectedId = choice === undefined ? linkedId : choice;

    const changed = isEdit && choice !== undefined && choice !== linkedId;

    const linkedMap = maps.find((m) => m.id === linkedId);

    const canUnlink =
        !linkedMap ||
        Math.max(linkedMap.cols, linkedMap.rows) <= MAP_LIMITS.photoMaxSide;

    const select = useCallback(
        async (id: string | null) => {
            if (id === null && !canUnlink) return;

            if (
                isEdit &&
                hadMap &&
                choice === undefined &&
                id !== selectedId &&
                !(await confirm({
                    title: t('relink.title'),
                    description: t('relink.description'),
                    confirmLabel: t('relink.confirm'),
                    destructive: true,
                }))
            )
                return;

            setChoice(id);
        },
        [isEdit, hadMap, choice, selectedId, canUnlink, confirm, t]
    );

    const importCatalogEntry = useCallback(
        async (entry: MapCatalogEntry, parsed?: UvttImport) => {
            const created = await catalogImport.importEntry(entry, parsed);

            await select(created.id);
        },
        [catalogImport, select]
    );

    return {
        visible: isEdit ? linkedId !== null || (!locked && enabled) : enabled,
        maps,
        mapsQuery: query,
        maxSide: battleMapMaxSide({ mapLibraryEnabled: enabled }),
        isLinked: linkedId !== null && !changed,
        wasLinked: linkedId !== null,
        canUnlink,
        isLocked: locked,
        isChanged: changed,
        selectedId,
        select,
        catalogOpen,
        setCatalogOpen,
        importCatalogEntry,
        isImportingCatalog: catalogImport.isPending,
        canImportCatalog: enabled && !locked,
        canGenerate: enabled && !locked,
    };
}

export type BattleLibraryMap = ReturnType<typeof useBattleLibraryMap>;

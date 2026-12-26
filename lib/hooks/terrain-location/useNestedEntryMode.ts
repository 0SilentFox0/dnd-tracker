'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import type { EntryMode } from './useTerrainEntryFlow';

import { getTerrainScene } from '@/lib/api/terrain';
import { SETTLEMENT_MARKER_ICONS } from '@/lib/constants/campaign/world';
import { terrainKeys } from '@/lib/hooks/terrain/keys';

interface Args {
    campaignId: string;
    nested: boolean;
    mapId?: string;
    parentIcon?: string | null;
}

export const defaultNestedMode = (parentIcon?: string | null): EntryMode =>
    parentIcon && SETTLEMENT_MARKER_ICONS.includes(parentIcon) ? 'location' : 'world';

/** Region or settlement for a nested map: a saved scene decides, otherwise the user's choice, otherwise the parent marker's icon. */
export function useNestedEntryMode({ campaignId, nested, mapId, parentIcon }: Args) {
    const [chosen, setChosen] = useState<EntryMode | null>(null);

    const saved = useQuery({
        queryKey: terrainKeys.scene({ kind: 'world', campaignId, mapId: mapId ?? '' }),
        queryFn: () => getTerrainScene({ kind: 'world', campaignId, mapId: mapId as string }),
        enabled: nested && !!mapId,
        staleTime: 30_000,
    });

    const savedMode: EntryMode | null = saved.data?.scene ? (saved.data.scene.mode === 'world' ? 'world' : 'location') : null;

    const mode: EntryMode = !nested ? 'world' : (savedMode ?? chosen ?? defaultNestedMode(parentIcon));

    return { mode, setMode: setChosen, showToggle: nested && !savedMode };
}

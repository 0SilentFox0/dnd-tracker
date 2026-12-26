'use client';

import { useMemo } from 'react';

import { useCallSession } from './call-context';

import { useCharacters } from '@/lib/hooks/characters/useCharacters';
import { buildUserAccents, tileAccent } from '@/lib/utils/call/tile-accent';
import type { CallTileAccent } from '@/types/media/call';

export function useTileAccents(enabled: boolean) {
    const { campaignId } = useCallSession();

    const { data } = useCharacters(campaignId, {
        compact: true,
        enabled: enabled && !!campaignId,
    });

    const accents = useMemo(() => buildUserAccents(data ?? []), [data]);

    return (tile: { id: string; isDM: boolean }): CallTileAccent =>
        tileAccent(accents, tile);
}

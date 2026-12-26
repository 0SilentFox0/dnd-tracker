'use client';

import { CallTile } from './CallTile';

import {
    CALL_MAX_TILES,
    CALL_SPEAKER_FADE_MS,
} from '@/lib/constants/media/call';
import { useTileAccents } from '@/lib/hooks/call';
import type { CallTileView } from '@/lib/hooks/call/room';
import { useNow } from '@/lib/hooks/common';
import { pickSpeaker } from '@/lib/utils/call/dock';
import type { CallDockMode } from '@/types/media/call';

export function CallTiles({
    mode,
    tiles,
    columns = false,
    stacked = false,
    compact = false,
    max = CALL_MAX_TILES,
}: {
    mode: CallDockMode;
    tiles: CallTileView[];
    columns?: boolean;
    stacked?: boolean;
    compact?: boolean;
    max?: number;
}) {
    const now = useNow(500, mode === 'speaker');

    const accentOf = useTileAccents(mode !== 'collapsed');

    if (mode === 'collapsed') return null;

    if (mode === 'speaker') {
        const speaker = pickSpeaker(tiles, now, CALL_SPEAKER_FADE_MS);

        return speaker ? (
            <CallTile
                tile={speaker}
                compact={compact}
                accent={accentOf(speaker)}
            />
        ) : null;
    }

    return (
        <div
            className={
                columns
                    ? 'grid grid-cols-2 gap-2'
                    : stacked
                      ? 'flex flex-col items-start gap-2'
                      : 'flex max-w-full flex-wrap gap-2'
            }
        >
            {tiles.slice(0, max).map((tile) => (
                <CallTile
                    key={tile.id}
                    tile={tile}
                    compact={compact}
                    accent={accentOf(tile)}
                />
            ))}
        </div>
    );
}

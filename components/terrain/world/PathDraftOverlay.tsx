'use client';

import { useSyncExternalStore } from 'react';

import type { PathDraft } from '@/lib/utils/terrain/paths/draft';
import type { TerrainStyle } from '@/types/maps/terrain';

const COLORS: Record<'river' | 'road', Record<TerrainStyle, string>> = {
    river: { color: '#477d89', ink: '#45301a' },
    road: { color: '#735230', ink: '#45301a' },
};

interface PathDraftOverlayProps {
    draft: PathDraft;
    size: { w: number; h: number };
    style: TerrainStyle;
}

export function PathDraftOverlay({ draft, size, style }: PathDraftOverlayProps) {
    const value = useSyncExternalStore(draft.subscribe, draft.get, () => null);

    if (!value || value.pts.length < 2) return null;

    return (
        <svg
            viewBox={`0 0 ${size.w} ${size.h}`}
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
        >
            <polyline
                points={value.pts.map(([x, y]) => `${x},${y}`).join(' ')}
                fill="none"
                stroke={COLORS[value.kind][style]}
                strokeWidth={value.width}
                strokeLinecap={value.roadStyle === 'trail' ? 'butt' : 'round'}
                strokeLinejoin="round"
                strokeDasharray={value.roadStyle === 'trail' ? `${value.width * 2.5} ${value.width * 1.5}` : undefined}
            />
        </svg>
    );
}

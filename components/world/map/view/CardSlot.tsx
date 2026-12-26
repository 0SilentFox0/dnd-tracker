'use client';

import type { ReactNode } from 'react';

import { useWorldMapLayout } from './WorldMapContext';

import { useElementSize } from '@/lib/hooks/common';
import { useMarkerBubblePosition } from '@/lib/hooks/world';
import type { MapPoint } from '@/types/campaign/world';

const CARD_FALLBACK_SIZE = { width: 208, height: 64 };

export function CardSlot({
    card,
}: {
    card: { point: MapPoint; content: ReactNode };
}) {
    const { box, crop, zoom, offset } = useWorldMapLayout();

    const { ref, size } = useElementSize<HTMLDivElement>();

    const pos = useMarkerBubblePosition({
        point: card.point,
        box,
        crop,
        zoom,
        offset,
        size: size.width > 0 ? size : CARD_FALLBACK_SIZE,
    });

    return (
        <div
            ref={ref}
            data-testid="world-map-card"
            data-placement={pos.placement}
            className="absolute z-20 w-max max-w-[calc(100%-1rem)]"
            style={{ left: pos.left, top: pos.top }}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
        >
            {card.content}
        </div>
    );
}

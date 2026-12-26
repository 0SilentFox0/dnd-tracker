'use client';

import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { useZoneVertexDrag } from '@/lib/hooks/world';
import type { MapPoint, Polygon } from '@/types/campaign/world';

interface ZoneVertexHandlesProps {
    markerId: string;
    polygon: Polygon;
    zoom: number;
    pointAt(clientX: number, clientY: number, alt: boolean): MapPoint;
    onPreview(polygon: Polygon | null): void;
    onChange(markerId: string, polygon: Polygon): void;
}

// keyed: an unfinished drag or nudge belongs to the zone it started on
export function ZoneVertexHandles(props: ZoneVertexHandlesProps) {
    return <Handles key={props.markerId} {...props} />;
}

function Handles({
    markerId,
    polygon,
    zoom,
    pointAt,
    onPreview,
    onChange,
}: ZoneVertexHandlesProps) {
    const t = useTranslations('world.vertex');

    const {
        pts,
        dragging,
        pointer,
        begin,
        nudge,
        finishKeys,
        hasPendingKeys,
        remove,
    } = useZoneVertexDrag({
        markerId,
        polygon,
        pointAt,
        onPreview,
        onChange,
    });

    const place = (p: MapPoint) => ({
        left: `${p.x * 100}%`,
        top: `${p.y * 100}%`,
        transform: `translate(-50%, -50%) scale(${1 / zoom})`,
    });

    return (
        <>
            {pts.map((p, i) => {
                const q = pts[(i + 1) % pts.length];

                const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };

                return (
                    <span key={i} className="contents">
                        <HudButton
                            type="button"
                            data-vertex={i}
                            aria-label={t('vertex', { index: i + 1 })}
                            className="atlas-vertex"
                            style={place(p)}
                            aria-description={t('keys')}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === 'Escape') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    finishKeys(e.key === 'Enter');
                                    e.currentTarget.blur();
                                } else nudge(e, i);
                            }}
                            onBlur={() => {
                                if (hasPendingKeys()) finishKeys(true);
                            }}
                            onPointerDown={(e) => begin(e, i, pts)}
                            onPointerMove={pointer.onPointerMove}
                            onPointerUp={(e) => {
                                e.stopPropagation();
                                pointer.onPointerUp(e);
                            }}
                            onPointerCancel={pointer.onPointerCancel}
                            onDoubleClick={(e) => {
                                e.stopPropagation();
                                remove(i);
                            }}
                        />
                        {
                            <HudButton
                                type="button"
                                data-mid="true"
                                aria-label={t('insert')}
                                className="atlas-vertex"
                                style={{
                                    ...place(mid),
                                    visibility: dragging ? 'hidden' : undefined,
                                }}
                                onPointerDown={(e) => {
                                    const next = [
                                        ...pts.slice(0, i + 1),
                                        mid,
                                        ...pts.slice(i + 1),
                                    ];

                                    begin(e, i + 1, next, true);
                                }}
                                onPointerMove={pointer.onPointerMove}
                                onPointerUp={(e) => {
                                    e.stopPropagation();
                                    pointer.onPointerUp(e);
                                }}
                                onPointerCancel={pointer.onPointerCancel}
                            />
                        }
                    </span>
                );
            })}
        </>
    );
}

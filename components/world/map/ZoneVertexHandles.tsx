'use client';

import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { usePointerDrag } from '@/lib/hooks/common';
import { clamp } from '@/lib/utils/common/clamp';
import { closePolygon, nudgeStep } from '@/lib/utils/world/geometry';
import type { MapPoint, Polygon } from '@/types/world';

const MIN_VERTICES = 3;

interface ZoneVertexHandlesProps {
    markerId: string;
    polygon: Polygon;
    zoom: number;
    pointAt(clientX: number, clientY: number, alt: boolean): MapPoint;
    onPreview(polygon: Polygon | null): void;
    onChange(markerId: string, polygon: Polygon): void;
}

const toRing = (pts: MapPoint[]): Polygon | null => closePolygon(pts);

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

    const open = polygon.slice(0, -1).map(([x, y]): MapPoint => ({ x, y }));

    const [drag, setDrag] = useState<{
        index: number;
        pts: MapPoint[];
        insert: boolean;
    } | null>(null);

    const moved = useRef(false);

    const pending = useRef<MapPoint[] | null>(null);

    const pts = drag?.pts ?? open;

    const place = (p: MapPoint) => ({
        left: `${p.x * 100}%`,
        top: `${p.y * 100}%`,
        transform: `translate(-50%, -50%) scale(${1 / zoom})`,
    });

    const begin = (
        e: PointerEvent<HTMLElement>,
        index: number,
        base: MapPoint[],
        insert = false
    ) => {
        e.stopPropagation();
        moved.current = false;
        setDrag({ index, pts: base, insert });
        pointer.onPointerDown(e);
    };

    const move = (e: PointerEvent<HTMLElement>) => {
        if (!drag) return;

        moved.current = true;

        const next = drag.pts.map((p, i) =>
            i === drag.index ? pointAt(e.clientX, e.clientY, e.altKey) : p
        );

        setDrag({ ...drag, pts: next });
        onPreview(toRing(next));
    };

    const end = () => {
        if (!drag) return;

        const ring = toRing(drag.pts);

        setDrag(null);
        onPreview(null);

        if ((moved.current || drag.insert) && ring) onChange(markerId, ring);
    };

    const { handlers: pointer } = usePointerDrag<HTMLElement>({
        onMove: (_, e) => move(e),
        onEnd: end,
    });

    const nudge = (e: KeyboardEvent<HTMLElement>, index: number) => {
        const step = nudgeStep(e.key, e.shiftKey);

        if (!step) return;

        e.preventDefault();
        e.stopPropagation();

        const base = pending.current ?? open;

        const next = base.map((p, i) =>
            i === index
                ? {
                      x: clamp(p.x + step.dx, 0, 1),
                      y: clamp(p.y + step.dy, 0, 1),
                  }
                : p
        );

        pending.current = next;
        setDrag({ index, pts: next, insert: false });
        onPreview(toRing(next));
    };

    const finishKeys = (commit: boolean) => {
        const next = pending.current;

        pending.current = null;
        setDrag(null);
        onPreview(null);

        const ring = next && commit ? toRing(next) : null;

        if (ring) onChange(markerId, ring);
    };

    const remove = (index: number) => {
        if (open.length <= MIN_VERTICES) return;

        const ring = toRing(open.filter((_, i) => i !== index));

        if (ring) onChange(markerId, ring);
    };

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
                                if (pending.current) finishKeys(true);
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
                                    visibility: drag ? 'hidden' : undefined,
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

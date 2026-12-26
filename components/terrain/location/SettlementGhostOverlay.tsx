'use client';

import { useEffect, useMemo, useRef } from 'react';

import { type GhostStore, useSettlementGhost } from '@/lib/hooks/terrain-location';
import { drawSettlementGhost, ghostBounds } from '@/lib/utils/canvas/terrain/settlement/ghost';
import { STY, styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import type { PlaceReason } from '@/lib/utils/terrain/settlement/edit/validate';
import type { StampLook, TerrainStyle } from '@/types/maps/terrain';

const MAX_PX_PER_SU = 3;

interface Props {
    store: GhostStore;
    active: boolean;
    tex: SettlementTextures | null;
    paint: { style: TerrainStyle; look: StampLook };
    /** `k`: scene units per settlement unit; `scale`: CSS px per scene unit. */
    view: { k: number; scale: number };
    /** Reason text for a refused placement. */
    reasonLabel: (reason: PlaceReason) => string;
}

export function SettlementGhostOverlay({ store, active, tex, paint, view, reasonLabel }: Props) {
    const { style, look } = paint;

    const { k, scale } = view;

    const current = useSettlementGhost(store);

    const ghost = active ? current : null;

    const ref = useRef<HTMLCanvasElement>(null);

    const bounds = useMemo(() => (ghost ? ghostBounds(ghost) : null), [ghost]);

    useEffect(() => {
        const cv = ref.current;

        if (!cv || !ghost || !bounds || !tex) return;

        const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;

        const px = Math.min(MAX_PX_PER_SU, k * scale * dpr);

        cv.width = Math.max(1, Math.ceil((bounds[2] - bounds[0]) * px));
        cv.height = Math.max(1, Math.ceil((bounds[3] - bounds[1]) * px));

        const c = cv.getContext('2d');

        if (!c) return;

        const st = styleKey(style);

        c.setTransform(px, 0, 0, px, -bounds[0] * px, -bounds[1] * px);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        drawSettlementGhost(
            {
                c,
                st,
                S: STY[st],
                tex,
                createCanvas: (w, h) => {
                    const o = document.createElement('canvas');

                    o.width = w;
                    o.height = h;

                    return o;
                },
            },
            ghost,
            look
        );
    }, [ghost, bounds, tex, style, look, k, scale]);

    if (!ghost) return null;

    return (
        <>
            {bounds && (
                <canvas
                    ref={ref}
                    aria-hidden
                    className="absolute"
                    style={{
                        left: bounds[0] * k,
                        top: bounds[1] * k,
                        width: (bounds[2] - bounds[0]) * k,
                        height: (bounds[3] - bounds[1]) * k,
                    }}
                />
            )}
            {ghost.reason && (
                <span
                    role="status"
                    className="absolute origin-top-left whitespace-nowrap rounded-lg bg-hud-crimson px-2 py-0.5 text-xs text-hud-crimson-ink"
                    style={{
                        left: ghost.at.x * k + 16 / scale,
                        top: ghost.at.y * k + 16 / scale,
                        transform: `scale(${1 / scale})`,
                    }}
                >
                    {reasonLabel(ghost.reason)}
                </span>
            )}
        </>
    );
}

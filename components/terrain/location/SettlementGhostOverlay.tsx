'use client';

import { useEffect, useRef } from 'react';

import { drawSettlementGhost, ghostBounds, type SettlementGhost } from '@/lib/utils/canvas/terrain/settlement/ghost';
import { STY, styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import type { StampLook, TerrainStyle } from '@/types/terrain';

const MAX_PX_PER_SU = 3;

interface Props {
    ghost: SettlementGhost | null;
    tex: SettlementTextures | null;
    style: TerrainStyle;
    look: StampLook;
    /** Scene units per settlement unit. */
    k: number;
    /** CSS px per scene unit. */
    scale: number;
    /** Reason text for a refused placement. */
    reasonLabel: string | null;
}

export function SettlementGhostOverlay({ ghost, tex, style, look, k, scale, reasonLabel }: Props) {
    const ref = useRef<HTMLCanvasElement>(null);

    const bounds = ghost ? ghostBounds(ghost) : null;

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
        // eslint-disable-next-line react-hooks/exhaustive-deps -- bounds derive from ghost
    }, [ghost, tex, style, look, k, scale]);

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
            {reasonLabel && (
                <span
                    role="status"
                    className="absolute origin-top-left whitespace-nowrap rounded-md bg-hud-crimson px-2 py-0.5 text-xs text-hud-crimson-ink"
                    style={{
                        left: ghost.at.x * k + 16 / scale,
                        top: ghost.at.y * k + 16 / scale,
                        transform: `scale(${1 / scale})`,
                    }}
                >
                    {reasonLabel}
                </span>
            )}
        </>
    );
}

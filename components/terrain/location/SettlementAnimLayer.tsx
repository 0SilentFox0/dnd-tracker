'use client';

import { useCallback } from 'react';

import { AmbientCanvas } from '@/components/terrain/shared/AmbientCanvas';
import {
    SETTLEMENT_TEXTURE_FILES,
    SETTLEMENT_TEXTURES,
} from '@/lib/constants/terrain/settlement';
import { BAKE_TIME } from '@/lib/constants/terrain/world-channels';
import type { WorldAnimMask } from '@/lib/hooks/terrain';
import { createSettlementAnimRenderer } from '@/lib/utils/canvas/terrain/settlement/water/anim-renderer';

const MAX_EDGE = 2048;

interface Props {
    mask: WorldAnimMask;
    width: number;
    height: number;
}

function loadSea(): Promise<HTMLImageElement | undefined> {
    return new Promise((resolve) => {
        const img = new Image();

        img.onload = () => resolve(img);
        img.onerror = () => resolve(undefined);
        img.src = SETTLEMENT_TEXTURE_FILES[SETTLEMENT_TEXTURES.sea];
    });
}

export function SettlementAnimLayer({ mask, width, height }: Props) {
    const create = useCallback(
        (canvas: HTMLCanvasElement) => {
            const long = mask.format.settlementLong || 1400;

            const su =
                mask.w >= mask.h
                    ? { w: long, h: (long * mask.h) / mask.w }
                    : { w: (long * mask.w) / mask.h, h: long };

            const renderer = createSettlementAnimRenderer(canvas, {
                rgba: mask.rgba,
                w: mask.w,
                h: mask.h,
                style: mask.format.style,
                su,
            });

            if (!renderer) return null;

            let disposed = false;

            void loadSea().then((sea) => {
                if (disposed || !sea) return;

                renderer.setSea(sea);
                renderer.frame(BAKE_TIME);
            });

            return {
                resize: renderer.resize,
                frame: renderer.frame,
                dispose: () => {
                    disposed = true;
                    renderer.dispose();
                },
            };
        },
        [mask]
    );

    return (
        <AmbientCanvas
            create={create}
            size={{ width, height, maxEdge: MAX_EDGE }}
            still={BAKE_TIME}
            marker="data-terrain-settlement-anim"
        />
    );
}

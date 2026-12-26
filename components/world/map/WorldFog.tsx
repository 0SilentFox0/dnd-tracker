'use client';

import { useCallback, useEffect, useRef } from 'react';

import {
    type FogCanvasSetup,
    useCloudMotion,
    useFogCanvas,
    useFogQuality,
} from '@/lib/hooks/common';
import {
    fogDprScale,
    resizeCanvas,
} from '@/lib/utils/canvas/fog/fog-canvas';
import type { MaskPair } from '@/lib/utils/canvas/fog/reveal-mask';
import { createWorldFogPainter } from '@/lib/utils/canvas/fog/world-fog-painter';
import type { RevealShape } from '@/types/campaign/world';

const MAX_DPR = 2;

const CLOUD_MAX_PIXELS = 580_000;

const CLOUD_PIXEL_SCALE = 0.72;

const FALLBACK_FOG = 'rgba(54, 40, 26, 0.9)';

interface WorldFogProps {
    shapes: RevealShape[];
    radius: number;
    box: { width: number; height: number };
    crop?: { x: number; y: number };
    zoom: number;
    offset: { x: number; y: number };
    still?: boolean;
}

type Reveal = { first: number; start: number } | null;

const canvasScale = (cropped: boolean, area: number) =>
    cropped
        ? Math.min(CLOUD_PIXEL_SCALE, Math.sqrt(CLOUD_MAX_PIXELS / area))
        : fogDprScale(MAX_DPR);

export function WorldFog({
    shapes,
    radius,
    box,
    crop,
    zoom,
    offset,
    still: stillProp = false,
}: WorldFogProps) {
    const quality = useFogQuality();

    const still = stillProp || quality !== 'live';

    const ref = useRef<HTMLCanvasElement>(null);

    const seen = useRef(shapes.length);

    const reveal = useRef<Reveal>(null);

    const masksRef = useRef<MaskPair | null>(null);

    const { width: boxW, height: boxH } = box;

    const cropX = crop?.x ?? 0;

    const cropY = crop?.y ?? 0;

    const paintWidth = boxW - 2 * cropX;

    const paintHeight = boxH - 2 * cropY;

    const cropped = !!crop;

    const motionRef = useCloudMotion(cropped);

    const view = useRef({ zoom, offset });

    const repaint = useRef<() => void>(() => {});

    useEffect(() => {
        view.current = { zoom, offset: { x: offset.x, y: offset.y } };
        repaint.current();
    }, [zoom, offset.x, offset.y]);

    const setup = useCallback<FogCanvasSetup>(
        ({ canvas, ctx }) => {
            if (paintWidth <= 0 || paintHeight <= 0) return null;

            const scale = canvasScale(cropped, paintWidth * paintHeight);

            const w = Math.max(1, Math.round(paintWidth * scale));

            const h = Math.max(1, Math.round(paintHeight * scale));

            resizeCanvas(canvas, w, h);

            const start = performance.now();

            if (still || shapes.length < seen.current) reveal.current = null;
            else if (shapes.length > seen.current)
                reveal.current = { first: seen.current, start };

            seen.current = shapes.length;

            if (cropped) masksRef.current ??= newMaskPair();

            return createWorldFogPainter({
                ctx,
                shapes,
                radius,
                box: { width: boxW, height: boxH },
                crop: { x: cropX, y: cropY },
                cropped,
                paint: { width: paintWidth, height: paintHeight },
                pixels: { w, h, sx: w / paintWidth, sy: h / paintHeight },
                still,
                fill:
                    getComputedStyle(canvas)
                        .getPropertyValue('--atlas-fog')
                        .trim() || FALLBACK_FOG,
                getView: () => view.current,
                motion: cropped ? motionRef.current : null,
                masks: cropped ? masksRef.current : null,
                reveal: reveal.current,
                onRevealDone: (done) => {
                    if (reveal.current === done) reveal.current = null;
                },
                start,
            });
        },
        [
            shapes,
            radius,
            boxW,
            boxH,
            cropX,
            cropY,
            paintWidth,
            paintHeight,
            cropped,
            still,
            motionRef,
        ]
    );

    const requestPaint = useFogCanvas(ref, setup);

    useEffect(() => {
        repaint.current = requestPaint;
    }, [requestPaint]);

    return (
        <canvas
            ref={ref}
            data-testid="world-fog"
            aria-hidden
            className="pointer-events-none absolute top-0 left-0"
            style={{
                left: cropX,
                top: cropY,
                width: paintWidth,
                height: paintHeight,
            }}
        />
    );
}

function newMaskPair(): MaskPair {
    return {
        core: document.createElement('canvas'),
        feathered: document.createElement('canvas'),
    };
}

'use client';

import { useEffect, useMemo, useRef } from 'react';

import {
    type FogQuality,
    useCloudMotion,
    useFogCanvas,
    useFogCompact,
    useFogQuality,
    usePaletteVersion,
} from '@/lib/hooks/common';
import { mapPixelSize } from '@/lib/utils/battle/grid/layout';
import {
    cloudTexture,
    type FogPalette,
} from '@/lib/utils/canvas/fog/cloud-texture';
import {
    fadeProgress,
    FOG_FADE_MS,
    fogDprScale,
    resizeCanvas,
} from '@/lib/utils/canvas/fog/fog-canvas';
import { cellsToMask, diffAdded } from '@/lib/utils/canvas/fog/fog-mask';
import { readFogPalette } from '@/lib/utils/canvas/fog/fog-palette';
import {
    crossfadeMasks,
    type FeatheredMask,
    featherMask,
} from '@/lib/utils/canvas/fog/mask-canvas';
import type { GridKind } from '@/types/battle-grid';

const MAX_DPR = 1.5;

const NO_CELLS: ReadonlySet<string> = new Set();

interface FogGrid {
    cols: number;
    rows: number;
    cellPx: number;
    kind?: GridKind;
    window: { x: number; y: number; cols: number; rows: number } | null;
}

interface Previous {
    key: string;
    visible: ReadonlySet<string>;
    feathered: FeatheredMask;
}

function clampWindow(grid: FogGrid) {
    const w = grid.window;

    if (!w) return { x: 0, y: 0, cols: grid.cols, rows: grid.rows };

    const x = Math.max(0, Math.min(grid.cols, w.x));

    const y = Math.max(0, Math.min(grid.rows, w.y));

    return {
        x,
        y,
        cols: Math.max(0, Math.min(grid.cols - x, w.cols + (w.x - x))),
        rows: Math.max(0, Math.min(grid.rows - y, w.rows + (w.y - y))),
    };
}

function drawCover(
    ctx: CanvasRenderingContext2D,
    image: CanvasImageSource & { width: number; height: number },
    width: number,
    height: number
) {
    const scale = Math.max(width / image.width, height / image.height);

    const w = image.width * scale;

    const h = image.height * scale;

    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}

export function FogSurface({
    grid,
    visible,
    explored = NO_CELLS,
    quality: forced,
}: {
    grid: FogGrid;
    visible: ReadonlySet<string> | null;
    explored?: ReadonlySet<string>;
    quality?: FogQuality;
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const previous = useRef<Previous | null>(null);

    const detected = useFogQuality();

    const compact = useFogCompact();

    const quality = forced ?? detected;

    const paletteVersion = usePaletteVersion();

    const { cols, rows, cellPx, kind = 'square' } = grid;

    const hex = kind === 'hex';

    const mask = useMemo(
        () => cellsToMask(cols, rows, visible, explored, undefined, kind),
        [cols, rows, visible, explored, kind]
    );

    const full = mapPixelSize({ cols, rows }, cellPx, kind);

    const area = hex ? { x: 0, y: 0, cols, rows } : clampWindow(grid);

    const areaW = hex ? full.width : area.cols * cellPx;

    const areaH = hex ? full.height : area.rows * cellPx;

    const motionRef = useCloudMotion(quality === 'live');

    const visibleRef = useRef(visible);

    useEffect(() => {
        visibleRef.current = visible;
    });

    useFogCanvas(
        canvasRef,
        ({ canvas, ctx }) => {
            const feathered = featherMask(mask);

            if (!feathered || area.cols <= 0 || area.rows <= 0) return null;

            const cssW = areaW;

            const cssH = areaH;

            const mapW = full.width;

            const mapH = full.height;

            const scale = fogDprScale(MAX_DPR) * (compact ? 0.5 : 1);

            const width = Math.max(1, Math.round(cssW * scale));

            const height = Math.max(1, Math.round(cssH * scale));

            resizeCanvas(canvas, width, height);

            const palette: FogPalette = readFogPalette(canvas);

            const motion = quality === 'live' ? motionRef.current : null;

            const prev = previous.current;

            const nextVisible = visibleRef.current ?? NO_CELLS;

            const animate =
                quality === 'live' &&
                !!prev &&
                prev.key !== mask.key &&
                prev.feathered.canvas.width === feathered.canvas.width &&
                prev.feathered.canvas.height === feathered.canvas.height &&
                diffAdded(prev.visible, nextVisible).length > 0;

            previous.current = {
                key: mask.key,
                visible: nextVisible,
                feathered,
            };

            const blend = animate ? document.createElement('canvas') : null;

            const paint = (seconds: number, progress: number) => {
                let active = feathered;

                if (blend && prev && progress < 1) {
                    crossfadeMasks(blend, prev.feathered, feathered, progress);
                    active = { ...feathered, canvas: blend };
                }

                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = 1;
                ctx.clearRect(0, 0, width, height);
                ctx.setTransform(
                    width / cssW,
                    0,
                    0,
                    height / cssH,
                    (-area.x * cellPx * width) / cssW,
                    (-area.y * cellPx * height) / cssH
                );

                if (quality === 'flat') {
                    ctx.fillStyle = palette.flat;
                    ctx.fillRect(0, 0, mapW, mapH);
                } else {
                    const cloud = motion?.render(seconds, palette)
                        ? motion.canvas
                        : cloudTexture(palette);

                    if (cloud) drawCover(ctx, cloud, mapW, mapH);
                }

                ctx.globalCompositeOperation = 'destination-out';
                ctx.drawImage(
                    active.canvas,
                    active.gutter,
                    active.gutter,
                    mask.width,
                    mask.height,
                    0,
                    0,
                    mapW,
                    mapH
                );
                ctx.globalCompositeOperation = 'source-over';
            };

            paint(0, animate ? 0 : 1);

            if (!(quality === 'live' && motion)) {
                if (animate) paint(0, 1);

                return null;
            }

            const started = performance.now();

            return {
                animate: true,
                paint: (now) => {
                    const progress = animate
                        ? fadeProgress(now, started, FOG_FADE_MS)
                        : 1;

                    paint(now / 1000, progress);
                },
            };
        },
        [
            mask,
            quality,
            compact,
            paletteVersion,
            cols,
            rows,
            cellPx,
            kind,
            full.width,
            full.height,
            areaW,
            areaH,
            area.x,
            area.y,
            area.cols,
            area.rows,
        ],
        { offscreen: 'skip' }
    );

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            data-fog-surface=""
            data-fog-quality={quality}
            className="pointer-events-none absolute"
            style={{
                left: area.x * cellPx,
                top: area.y * cellPx,
                width: areaW,
                height: areaH,
            }}
        />
    );
}

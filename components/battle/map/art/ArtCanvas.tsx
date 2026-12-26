'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';

import type { ArtPreviewState } from '../battle-map-types';
import { AnimatedFloorCanvas } from './AnimatedFloorCanvas';

import { useFogQuality } from '@/lib/hooks/common';
import { gridOf, mapPixelSize, mapSize, UNIT } from '@/lib/utils/battle/grid';
import { bakePixelSize } from '@/lib/utils/battle/map-art/bake-size';
import { dirtyChunks } from '@/lib/utils/battle/map-art/dirty';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { parseChunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import { animatedFloorGroups, floorAnimationMode } from '@/lib/utils/canvas/map-art/animated-cells';
import { layerFactory } from '@/lib/utils/canvas/map-art/bake';
import {
    type ArtAssets,
    artTextureUrls,
    chunkPixelRect,
    loadArtAssets,
    paintScene,
} from '@/lib/utils/canvas/map-art/paint-scene';
import { markPainted } from '@/lib/utils/canvas/paint-mark';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { MapArtScene } from '@/types/battle-map';

const MAX_SIDE_PX = 4096;

interface Props {
    map: BattleMapConfig;
    art: ArtPreviewState;
    cellPx: number;
}

function useArtAssets(scene: MapArtScene): ArtAssets | null {
    const [assets, setAssets] = useState<ArtAssets | null>(null);

    const textureKey = useMemo(
        () => [...new Set(artTextureUrls(scene))].sort().join('\n'),
        [scene]
    );

    useEffect(() => {
        let alive = true;

        void loadArtAssets(textureKey ? textureKey.split('\n') : []).then((a) => {
            if (alive) setAssets(a);
        });

        return () => {
            alive = false;
        };
    }, [textureKey]);

    return assets;
}

export const ArtCanvas = memo(function ArtCanvas({
    map: { cols, rows, gridType },
    art,
    cellPx,
}: Props) {
    const { scene, mapId, revision } = art;

    // a battle delta brings a new map object of the same size: the picture stays
    const map = useMemo(
        () => ({ cols, rows, gridType }),
        [cols, rows, gridType]
    );

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const painted = useRef<{
        scene: MapArtScene;
        map: MapDims;
        mapId: string;
        px: number;
        assets: ArtAssets;
        skip: boolean;
    } | null>(null);

    const assets = useArtAssets(scene);

    const [floorLive, setFloorLive] = useState(false);

    const quality = useFogQuality();

    const groups = useMemo(() => animatedFloorGroups(scene, map), [scene, map]);

    const mode = floorAnimationMode(quality, groups.length > 0);

    const skipAnimated = mode !== 'static' && floorLive;

    const grid = gridOf(map);

    const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;

    const size = mapSize(map, grid);

    const side = Math.max(size.width, size.height) / UNIT;

    const px = Math.max(1, Math.min(cellPx * dpr, Math.floor(MAX_SIDE_PX / side)));

    const css = mapPixelSize(map, cellPx, grid);

    const createLayer = useMemo(() => layerFactory(), []);

    useEffect(() => {
        const canvas = canvasRef.current;

        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx || !assets) return;

        const frame = requestAnimationFrame(() => {
            const prev = painted.current;

            const size = bakePixelSize(map, px);

            const base = {
                scene,
                map,
                cellPx: px,
                seed: mapId,
                assets,
                skipAnimated,
                createLayer,
            };

            const dirty =
                prev &&
                prev.map === map &&
                prev.mapId === mapId &&
                prev.px === px &&
                prev.assets === assets &&
                prev.skip === skipAnimated
                    ? dirtyChunks(prev.scene, scene, grid)
                    : 'all';

            if (canvas.width !== size.width || canvas.height !== size.height) {
                canvas.width = size.width;
                canvas.height = size.height;
            }

            if (dirty === 'all') {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                paintScene(ctx, base);
            } else {
                for (const key of dirty) {
                    const c = parseChunkKey(key);

                    if (!c) continue;

                    const clip = chunkPixelRect(c.cx, c.cy, map, px, 1);

                    if (clip.width <= 0 || clip.height <= 0) continue;

                    ctx.save();
                    ctx.clearRect(clip.x, clip.y, clip.width, clip.height);
                    paintScene(ctx, { ...base, clip });
                    ctx.restore();
                }
            }

            painted.current = { scene, map, mapId, px, assets, skip: skipAnimated };
            markPainted(canvas);
        });

        return () => cancelAnimationFrame(frame);
    }, [scene, revision, px, assets, mapId, map, grid, skipAnimated, createLayer]);

    return (
        <>
            {mode !== 'static' && assets && (
                <AnimatedFloorCanvas
                    map={map}
                    groups={groups}
                    assets={assets}
                    mode={mode}
                    css={css}
                    onLive={setFloorLive}
                />
            )}
            <canvas
                ref={canvasRef}
                data-art-canvas
                className="pointer-events-none absolute left-0 top-0"
                style={{ width: css.width, height: css.height }}
            />
        </>
    );
});

'use client';

import { useMemo, useRef, useState } from 'react';

import type { EditorCore, EditorStamps, Point } from './types';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { stampDef } from '@/lib/constants/map-art/stamps';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { mapSize, UNIT } from '@/lib/utils/battle/grid/layout';
import { renumberZ, snapStampCenter } from '@/lib/utils/battle/map-art';
import { clamp } from '@/lib/utils/common/clamp';
import type { MapArtStamp } from '@/types/maps/battle-map';

export const STAMP_SCALE = MAP_ART_LIMITS.stampScale;

const GHOST_STEP = 15;

const normalizeRot = (rot: number): number => ((rot % 360) + 360) % 360;

const topZ = (all: readonly MapArtStamp[]) =>
    all.reduce((z, s) => Math.max(z, s.z), -1) + 1;

export function useArtStamps({
    commit,
    rawRef,
    mapRef,
    setNotice,
}: EditorCore): EditorStamps {
    const [asset, setAsset] = useState<string | null>(null);

    const [snap, setSnap] = useState(true);

    const [showAllBlocking, setShowAllBlocking] = useState(false);

    const [ghost, setGhost] = useState({ rot: 0, flip: false });

    const [selectedId, select] = useState<string | null>(null);

    const seq = useRef(0);

    const newId = () =>
        `s${Date.now().toString(36)}${(seq.current++).toString(36)}`;

    return useMemo<EditorStamps>(() => {
        const edit = (
            fn: (all: MapArtStamp[]) => MapArtStamp[],
            coalesceKey?: string
        ) => {
            const base = rawRef.current;

            if (base) commit({ ...base, stamps: fn(base.stamps) }, coalesceKey);
        };

        const full = () => {
            if ((rawRef.current?.stamps.length ?? 0) < MAP_ART_LIMITS.stamps)
                return false;

            setNotice({ message: 'maps.editor.stamps.limit' });

            return true;
        };

        const clampTo = (p: Point): Point => {
            const { width, height } = mapSize(mapRef.current, gridOf(mapRef.current));

            return { x: clamp(p.x, 0, width), y: clamp(p.y, 0, height) };
        };

        const snapped = (
            at: Point,
            def: { cols: number; rows: number },
            rot: number
        ) => snapStampCenter(at, { cols: def.cols, rows: def.rows, rot }, mapRef.current);

        const updateOne = (
            s: MapArtStamp,
            patch: Partial<Omit<MapArtStamp, 'id'>>
        ): MapArtStamp => {
            const next = { ...s, ...patch };

            const def = stampDef(s.asset);

            if (
                snap &&
                def &&
                (('x' in patch && 'y' in patch) || 'rot' in patch || 'scale' in patch)
            )
                Object.assign(next, snapped(next, def, next.rot));

            return {
                ...next,
                rot: normalizeRot(next.rot),
                scale: clamp(next.scale, STAMP_SCALE.min, STAMP_SCALE.max),
                ...clampTo(next),
            };
        };

        return {
            asset,
            setAsset,
            snap,
            setSnap,
            showAllBlocking,
            setShowAllBlocking,
            ghost,
            rotateGhost: (dir) =>
                setGhost((g) => ({
                    ...g,
                    rot: normalizeRot(g.rot + dir * GHOST_STEP),
                })),
            flipGhost: () => setGhost((g) => ({ ...g, flip: !g.flip })),
            selectedId,
            select,
            place: (at) => {
                const base = rawRef.current;

                if (!base || !asset || full()) return;

                const def = stampDef(asset);

                const pos = clampTo(snap && def ? snapped(at, def, ghost.rot) : at);

                const stamp: MapArtStamp = {
                    id: newId(),
                    asset,
                    ...pos,
                    rot: ghost.rot,
                    scale: 1,
                    flip: ghost.flip,
                    z: topZ(base.stamps),
                };

                edit((all) => renumberZ([...all, stamp]));
            },
            update: (id, patch, coalesceKey) =>
                edit(
                    (all) => all.map((s) => (s.id === id ? updateOne(s, patch) : s)),
                    coalesceKey
                ),
            remove: (id) => {
                edit((all) => all.filter((s) => s.id !== id));
                select((cur) => (cur === id ? null : cur));
            },
            duplicate: (id) => {
                const base = rawRef.current;

                const src = base?.stamps.find((s) => s.id === id);

                if (!base || !src || full()) return;

                const copy: MapArtStamp = {
                    ...src,
                    ...clampTo({ x: src.x + UNIT / 2, y: src.y + UNIT / 2 }),
                    id: newId(),
                    z: topZ(base.stamps),
                };

                edit((all) => renumberZ([...all, copy]));
                select(copy.id);
            },
            reorder: (id, dir) =>
                edit((all) =>
                    renumberZ(
                        all.map((s) => (s.id === id ? { ...s, z: s.z + dir } : s))
                    )
                ),
        };
    }, [asset, snap, showAllBlocking, ghost, selectedId, commit, rawRef, mapRef, setNotice]);

}

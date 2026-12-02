'use client';

import { useCallback, useMemo, useRef, useState } from 'react';

import { notice, withoutKeys } from './scene-helpers';
import type { ArtTool, EditorCore, Materials, MaterialsPatch } from './types';

import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { MAP_LIMITS } from '@/lib/constants/map-limits';
import type { EdgeEditing } from '@/lib/hooks/battle/map-tools/useEdgeStroke';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellCenter, unitOf } from '@/lib/utils/battle/grid/layout';
import {
    applyFloorStroke,
    decodeFloors,
    encodeFloors,
    type FloorChunks,
    roomPerimeter,
} from '@/lib/utils/battle/map-art';
import { brushFootprint, type TileEditTool } from '@/lib/utils/battle/tiles/edit';
import type { GridPoint } from '@/types/battle-grid';
import type { MapArtLight, MapArtScene } from '@/types/battle-map';

const MAX_LIGHTS = 64;

const FLOOR_TOOLS: Partial<Record<ArtTool, TileEditTool>> = {
    floor: 'brush',
    'floor-fill': 'fill',
    'floor-erase': 'eraser',
};

export function useArtTools({
    commit,
    rawRef,
    mapRef,
    setNotice,
    raw,
    selectLight,
}: EditorCore & {
    raw: MapArtScene | null;
    selectLight(id: string): void;
}) {
    const [tool, setTool] = useState<ArtTool | null>(null);

    const [size, setSize] = useState(1);

    const [materials, setMaterials] = useState<Materials>({
        floor: DEFAULT_ART.floor,
        wall: DEFAULT_ART.wall,
        blocked: null,
        opening: { kind: 'door', material: DEFAULT_ART.door, locked: false },
    });

    const chunkCache = useRef(new WeakMap<MapArtScene, FloorChunks>());

    const chunksOf = useCallback((scene: MapArtScene): FloorChunks => {
        let chunks = chunkCache.current.get(scene);

        if (!chunks) {
            chunks = decodeFloors(scene.floors);
            chunkCache.current.set(scene, chunks);
        }

        return chunks;
    }, []);

    const setMaterial = useCallback((patch: MaterialsPatch) => {
        setMaterials((m) => ({
            ...m,
            ...patch,
            opening: { ...m.opening, ...patch.opening },
        }));
    }, []);

    const paintFloor = useCallback(
        (
            base: MapArtScene,
            points: readonly GridPoint[],
            code: number,
            brushSize: number,
            editTool: TileEditTool
        ): MapArtScene => {
            const result = applyFloorStroke({
                chunks: chunksOf(base),
                points,
                code,
                brushSize,
                tool: editTool,
                map: mapRef.current,
            });

            if (result.changes.length === 0) return base;

            const next = { ...base, floors: encodeFloors(result.chunks) };

            chunkCache.current.set(next, result.chunks);

            return next;
        },
        [chunksOf, mapRef]
    );

    const strokeBlocked = useCallback(
        (base: MapArtScene, cell: GridPoint) => {
            const key = cellKey(cell);

            if (key in base.blocked) {
                commit({ ...base, blocked: withoutKeys(base.blocked, [key]) });

                return;
            }

            if (Object.keys(base.blocked).length >= MAP_LIMITS.maxTerrainCells) {
                setNotice(notice('terrainLimit'));

                return;
            }

            commit({
                ...base,
                blocked: { ...base.blocked, [key]: materials.blocked },
            });
        },
        [commit, materials.blocked, setNotice]
    );

    const strokeLight = useCallback(
        (base: MapArtScene, cell: GridPoint) => {
            if (base.lights.length >= MAX_LIGHTS) {
                setNotice(notice('lightLimit'));

                return;
            }

            const at = cellCenter(cell, gridOf(mapRef.current));

            const light: MapArtLight = {
                id: crypto.randomUUID(),
                x: at.x,
                y: at.y,
                radius: unitOf(4),
                color: '#ffb347',
                intensity: 0.8,
            };

            commit({ ...base, lights: [...base.lights, light] });
            selectLight(light.id);
        },
        [commit, mapRef, selectLight, setNotice]
    );

    const onCellStroke = useCallback(
        (cells: GridPoint[]) => {
            const base = rawRef.current;

            if (!base || !tool || cells.length === 0) return;

            const floorTool = FLOOR_TOOLS[tool];

            if (floorTool) {
                const code = tool === 'floor-erase' ? 0 : materials.floor;

                const painted = paintFloor(base, cells, code, size, floorTool);

                const keys = [
                    ...brushFootprint(cells, size, mapRef.current, gridOf(mapRef.current)).keys(),
                ];

                // blocked is derived from the scene on save, so erasing must drop it here
                commit(
                    tool === 'floor-erase' && keys.some((k) => k in painted.blocked)
                        ? { ...painted, blocked: withoutKeys(painted.blocked, keys) }
                        : painted
                );

                return;
            }

            if (tool === 'room') {
                const room = roomPerimeter(mapRef.current, cells[0], cells[cells.length - 1]);

                const walls = { ...base.walls };

                for (const k of room.edges) walls[k] = materials.wall;

                commit(paintFloor({ ...base, walls }, room.cells, materials.floor, 1, 'brush'));

                return;
            }

            if (tool === 'blocked') strokeBlocked(base, cells[0]);
            else if (tool === 'light') strokeLight(base, cells[0]);
        },
        [tool, materials, size, commit, paintFloor, rawRef, mapRef, strokeBlocked, strokeLight]
    );

    const edgeEditing = useMemo<EdgeEditing | null>(() => {
        if (!raw) return null;

        if (tool === 'wall' || tool === 'wall-erase') {
            const erase = tool === 'wall-erase';

            return {
                existing: new Set(Object.keys(raw.walls)),
                ...(erase && { erase: true }),
                onCommit: (add: string[], remove: string[]) => {
                    const walls = { ...raw.walls };

                    if (!erase) for (const k of add) walls[k] = materials.wall;

                    for (const k of remove) delete walls[k];

                    commit({
                        ...raw,
                        walls,
                        openings: withoutKeys(raw.openings, remove),
                    });
                },
            };
        }

        if (tool === 'opening') {
            const { kind, material, locked } = materials.opening;

            return {
                existing: new Set(Object.keys(raw.openings)),
                onCommit: (add: string[], remove: string[]) => {
                    const onWall = add.filter((k) => k in raw.walls);

                    if (onWall.length < add.length) setNotice(notice('openingNeedsWall'));

                    if (!onWall.length && !remove.length) return;

                    const openings = withoutKeys(raw.openings, remove);

                    for (const k of onWall)
                        openings[k] = {
                            kind,
                            material,
                            ...(kind === 'door' && locked && { locked: true }),
                        };

                    commit({ ...raw, openings });
                },
            };
        }

        return null;
    }, [raw, tool, materials, commit, setNotice]);

    return {
        tool,
        setTool,
        brush: { size, setSize },
        materials: { ...materials, set: setMaterial },
        onCellStroke,
        edgeEditing,
    };
}

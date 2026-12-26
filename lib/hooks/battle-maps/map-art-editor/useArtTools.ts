'use client';

import { useCallback, useMemo, useState } from 'react';

import { newLight, toggleBlocked, unblock } from './cell-strokes';
import { openingEditing, wallEditing } from './edge-editing';
import { notice } from './scene-helpers';
import type { ArtTool, EditorCore, Materials, MaterialsPatch } from './types';
import { useFloorPaint } from './useFloorPaint';

import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import type { EdgeEditing } from '@/lib/hooks/battle/map-tools/useEdgeStroke';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellCenter } from '@/lib/utils/battle/grid/layout';
import { roomPerimeter } from '@/lib/utils/battle/map-art';
import { brushFootprint, type TileEditTool } from '@/lib/utils/battle/tiles/edit';
import type { GridPoint } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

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

    const setMaterial = useCallback((patch: MaterialsPatch) => {
        setMaterials((m) => ({
            ...m,
            ...patch,
            opening: { ...m.opening, ...patch.opening },
        }));
    }, []);

    const paintFloor = useFloorPaint(mapRef);

    const onCellStroke = useCallback(
        (cells: GridPoint[]) => {
            const base = rawRef.current;

            if (!base || !tool || cells.length === 0) return;

            const map = mapRef.current;

            const floorTool = FLOOR_TOOLS[tool];

            if (floorTool) {
                const erase = tool === 'floor-erase';

                const painted = paintFloor(base, {
                    points: cells,
                    code: erase ? 0 : materials.floor,
                    brushSize: size,
                    tool: floorTool,
                });

                // blocked is derived from the scene on save, so erasing must drop it here
                commit(
                    erase
                        ? unblock(painted, [
                              ...brushFootprint(cells, size, map, gridOf(map)).keys(),
                          ])
                        : painted
                );
            } else if (tool === 'room') {
                const room = roomPerimeter(map, cells[0], cells[cells.length - 1]);

                const walls = { ...base.walls };

                for (const k of room.edges) walls[k] = materials.wall;

                commit(
                    paintFloor(
                        { ...base, walls },
                        {
                            points: room.cells,
                            code: materials.floor,
                            brushSize: 1,
                            tool: 'brush',
                        }
                    )
                );
            } else if (tool === 'blocked') {
                const next = toggleBlocked(base, cells, materials.blocked);

                if (next) commit(next);
                else setNotice(notice('terrainLimit'));
            } else if (tool === 'light') {
                const light = newLight(base, cellCenter(cells[0], gridOf(map)));

                if (!light) return setNotice(notice('lightLimit'));

                commit({ ...base, lights: [...base.lights, light] });
                selectLight(light.id);
            }
        },
        [tool, materials, size, commit, paintFloor, rawRef, mapRef, selectLight, setNotice]
    );

    const edgeEditing = useMemo<EdgeEditing | null>(() => {
        if (!raw) return null;

        if (tool === 'wall' || tool === 'wall-erase')
            return wallEditing(raw, {
                erase: tool === 'wall-erase',
                material: materials.wall,
                commit,
            });

        return tool === 'opening'
            ? openingEditing(raw, {
                  opening: materials.opening,
                  commit,
                  setNotice,
              })
            : null;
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

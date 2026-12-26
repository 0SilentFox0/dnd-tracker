import { CELL_PX } from '@/lib/constants/terrain/battle-size';
import { LEGACY_STAMP_PREFIX } from '@/lib/constants/terrain/stamps';
import { inBounds, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { mapSize } from '@/lib/utils/battle/grid/layout';
import { clipScene, emptyScene } from '@/lib/utils/battle/map-art/scene';
import type { ConvertMap } from '@/lib/utils/terrain/convert/from-map-art';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { stampMiddle } from '@/lib/utils/terrain/stamp-box';
import type { TerrainBattle, TerrainScene } from '@/types/maps/terrain';

interface Opened {
    scene: TerrainScene;
    masks: MaskSet;
}

function fitMasks(masks: MaskSet, size: { w: number; h: number }, step: { x: number; y: number }): MaskSet {
    const out = createMaskSet(size.w, size.h, masks.data.length);

    for (let y = 0; y < size.h; y++) {
        const fromY = Math.floor((y + 0.5) * step.y);

        if (fromY >= masks.h) break;

        for (let x = 0; x < size.w; x++) {
            const fromX = Math.floor((x + 0.5) * step.x);

            if (fromX >= masks.w) break;

            const from = (fromY * masks.w + fromX) * 4;

            const to = (y * size.w + x) * 4;

            masks.data.forEach((data, i) => {
                for (let c = 0; c < 4; c++) out.data[i][to + c] = data[from + c];
            });
        }
    }

    return out;
}

function clipBattle(battle: TerrainBattle, { cols, rows, grid }: ConvertMap): TerrainBattle {
    const { walls, openings, lights } = clipScene(
        { ...emptyScene(), walls: battle.walls, openings: battle.openings, lights: battle.lights },
        { cols, rows, gridType: grid }
    );

    const cellOverrides = Object.fromEntries(
        Object.entries(battle.cellOverrides).filter(([key]) => inBounds({ cols, rows }, parseCellKey(key)))
    );

    return { ...battle, cols, rows, walls, openings, lights, cellOverrides };
}

/**
 * A stored scene on a map whose size was changed outside the painter. Everything stays in its cell; the old mask files
 * are of the old size, so the scene forgets them and the next save uploads all masks.
 */
export function fitBattleScene({ scene, masks }: Opened, map: ConvertMap): Opened & { resized: boolean } {
    const { battle } = scene;

    if (!battle || (battle.cols === map.cols && battle.rows === map.rows)) return { scene, masks, resized: false };

    const before = mapSize(battle, map.grid);

    const after = mapSize(map, map.grid);

    const size = { w: map.cols * CELL_PX, h: map.rows * CELL_PX };

    // a hex map is not a whole number of cells wide, so its pixels per cell change with the size
    const scale = {
        x: (before.width / scene.size.w) * (size.w / after.width),
        y: (before.height / scene.size.h) * (size.h / after.height),
    };

    const longSide = Math.max(scene.size.w, scene.size.h) / Math.max(size.w, size.h);

    const stamps = scene.stamps
        .map((s) => ({
            ...s,
            x: s.x * scale.x,
            y: s.y * scale.y,
            s: s.t.startsWith(LEGACY_STAMP_PREFIX) ? s.s : s.s * longSide,
        }))
        .filter((s) => {
            const { x, y } = stampMiddle({ style: scene.style, size }, s);

            return x < size.w && y < size.h;
        });

    return {
        scene: { ...scene, size, stamps, masks: [], battle: clipBattle(battle, map) },
        masks: fitMasks(masks, size, {
            x: masks.w / scene.size.w / scale.x,
            y: masks.h / scene.size.h / scale.y,
        }),
        resized: true,
    };
}

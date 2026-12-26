import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import type {
    MaterialId,
    TerrainMode,
    TerrainScene,
    TerrainStyle,
} from '@/types/maps/terrain';

export function migrateTerrainScene(raw: unknown): TerrainScene {
    return terrainSceneSchema.parse(raw) as TerrainScene;
}

export function emptyScene(
    mode: TerrainMode,
    size: { w: number; h: number },
    style: TerrainStyle,
    seed: number,
    base: MaterialId
): TerrainScene {
    const scene: TerrainScene = {
        v: 1,
        mode,
        size: { w: size.w, h: size.h },
        style,
        seed,
        base,
        materials: [],
        masks: [],
        stamps: [],
        paths: [],
        labels: [],
        fx: [],
    };

    if (mode === 'battle') {
        scene.battle = {
            cols: size.w / 16,
            rows: size.h / 16,
            walls: {},
            openings: {},
            lights: [],
            ambient: { tint: '#000000', darkness: 0 },
            cellOverrides: {},
        };
    }

    return scene;
}

export function materialSlot(index: number): {
    mask: number;
    channel: 0 | 1 | 2 | 3;
} {
    if (!Number.isInteger(index) || index < 0 || index >= 16) {
        throw new RangeError(`Material index out of range: ${index}`);
    }

    return { mask: Math.floor(index / 4), channel: (index % 4) as 0 | 1 | 2 | 3 };
}

import { mapToArtScene } from './art-scene';

import { activeModeWithConfig } from '@/lib/utils/battle/modes';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { MapArtScene } from '@/types/battle-map';

interface Entry {
    look: unknown;
    walls: unknown;
    cols: number;
    rows: number;
    scene: MapArtScene;
}

const cache = new WeakMap<object, Entry>();

/** Same scene object until look, walls, the active mode config or the size change, so terrain/zone deltas keep it. */
export function cachedArtScene(map: BattleMapConfig): MapArtScene | null {
    const { look, walls, cols, rows } = map;

    const key = activeModeWithConfig(map)?.config ?? look;

    if (!look || typeof key !== 'object' || key === null) return null;

    const hit = cache.get(key);

    if (hit && hit.look === look && hit.walls === walls && hit.cols === cols && hit.rows === rows) {
        return hit.scene;
    }

    const scene = mapToArtScene(map);

    cache.set(key, { look, walls, cols, rows, scene });

    return scene;
}

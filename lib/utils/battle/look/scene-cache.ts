import { mapToArtScene } from './art-scene';

import { activeModeWithConfig } from '@/lib/utils/battle/modes';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

interface Entry {
    look: unknown;
    walls: unknown;
    blocked: unknown;
    cols: number;
    rows: number;
    scene: MapArtScene;
}

const cache = new WeakMap<object, Entry>();

/** Same scene object until look, walls, blocked cells, the active mode config or the size change, so terrain/zone deltas keep it. */
export function cachedArtScene(map: BattleMapConfig): MapArtScene | null {
    const { look, walls, blocked, cols, rows } = map;

    const key = activeModeWithConfig(map)?.config ?? look;

    if (!look || typeof key !== 'object' || key === null) return null;

    const hit = cache.get(key);

    if (hit && hit.look === look && hit.walls === walls && hit.blocked === blocked && hit.cols === cols && hit.rows === rows) {
        return hit.scene;
    }

    const scene = mapToArtScene(map);

    cache.set(key, { look, walls, blocked, cols, rows, scene });

    return scene;
}

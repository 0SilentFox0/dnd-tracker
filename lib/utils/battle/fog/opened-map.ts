import { knownMap } from './known-map';

import { replaceTerrain } from '@/lib/utils/battle/grid/obstacles/terrain';
import { manualLightsOf } from '@/lib/utils/battle/look/lights';
import { cellsLitBy } from '@/lib/utils/battle/vision/static-lit';
import type { BattleMapConfig } from '@/types/battle/grid';

/** A lamp is known by the light that falls on an open cell; the lamps of the look move to the map, so a stroke never sends the look again */
function withKnownLamps(
    known: BattleMapConfig,
    map: BattleMapConfig,
    cells: ReadonlySet<string>
): BattleMapConfig {
    if (!map.lights && !map.look?.lights) return known;

    const { lights: _lamps, ...look } = map.look ?? {};

    return {
        ...known,
        ...(map.look && { look: look as typeof map.look }),
        lights: manualLightsOf(map).filter((lamp) =>
            cellsLitBy(map, lamp).some((key) => cells.has(key))
        ),
    };
}

/** What a player has of a map under the fog the DM opens by hand: `cells` are open, `keepZones` are the zones of the players */
export function openedMap(
    map: BattleMapConfig,
    cells: ReadonlySet<string>,
    keepZones: ReadonlySet<string>
): BattleMapConfig {
    const known = knownMap(map, { cells, rim: true, keepZones });

    return withKnownLamps(
        // a zone with no cell in sight goes with its cells
        known.terrain === map.terrain
            ? known
            : replaceTerrain(known, known.terrain),
        map,
        cells
    );
}

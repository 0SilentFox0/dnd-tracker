import { onMapAndActive } from './emitters';
import type { LightEmitter } from './light';
import { carriesTorch } from './torch';

import { HERO_TORCH_CELLS, LOOK_LIGHT_PRESETS } from '@/lib/constants/battle';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, MapLight } from '@/types/battle-grid';

// the falloff is quadratic, so a radius-2 glow reads as ~1 cell; drawing it wider keeps 2 cells visibly lit
const TORCH_GLOW_CELLS = HERO_TORCH_CELLS + 1;

const torchAt = (x: number, y: number, radius: number): MapLight => ({
    ...LOOK_LIGHT_PRESETS.torch,
    x,
    y,
    radius,
});

/** Lamps carried by participants: their own emitters, else a default torch for each character. Drawing only: lighting rules read `lightEmitters`. */
export function carriedLights(
    participants: readonly BattleParticipant[],
    emitters: readonly LightEmitter[],
    map: Pick<BattleMapConfig, 'gridType'> | null | undefined,
    /** Without a scale the reach of an emitter cannot be drawn */
    cellFeet: number | undefined
): MapLight[] {
    const grid = gridOf(map);

    const own = emitters.flatMap((e) => {
        const at = e.cells[0];

        const radius = cellFeet ? (e.bright + e.dim) / cellFeet : 0;

        return at && radius > 0 ? [torchAt(at.x, at.y, radius)] : [];
    });

    const held = new Set(
        emitters.flatMap((e) => (e.cells[0] ? [cellKey(e.cells[0])] : []))
    );

    const torches = participants.flatMap((p) => {
        if (!carriesTorch(p) || !onMapAndActive(p)) return [];

        const at = cellsOf(p, grid)[0];

        return at && !held.has(cellKey(at))
            ? [torchAt(at.x, at.y, TORCH_GLOW_CELLS)]
            : [];
    });

    return [...own, ...torches];
}

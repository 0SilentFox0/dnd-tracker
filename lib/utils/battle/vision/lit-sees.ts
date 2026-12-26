import { canSee } from './can-see';
import { sightEnvOf } from './light-sources';
import { opaqueCellsOf, sightLineClear } from './shadowcast';
import type { LitSightEnv } from './sight';

import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export const isDimmed = (
    map: Pick<BattleMapConfig, 'ambientLight'> | null | undefined
): boolean => map?.ambientLight === 'dim' || map?.ambientLight === 'darkness';

/** Whether `viewer` sees `target` (any footprint cell) on a map with no mode; a missing position or a lit map never blocks. */
export function litSees(
    map: BattleMapConfig,
    viewer: BattleParticipant,
    target: BattleParticipant,
    cellFeet: number,
    env?: LitSightEnv
): boolean {
    const from = viewer.battleData.position;

    const at = target.battleData.position;

    if (!isDimmed(map) || !from || !at) return true;

    const scene = {
        ...(env ?? sightEnvOf(map, [viewer, target], cellFeet)),
        inView: (cell: GridPoint) =>
            sightLineClear(map, from, cell, opaqueCellsOf(map)),
        staticLit: () => !!target.battleData.litUnseen,
    };

    return cellsOf(target, gridOf(map)).some((cell) =>
        canSee(viewer, cell, scene)
    );
}

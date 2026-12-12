import { lightsOf } from './lights';

import { wallsOf } from '@/lib/utils/battle/grid/edges';
import type { BattleMapConfig, MapLight } from '@/types/battle-grid';

/** Closed doors are included: they cast shadows. */
export function lightingInputs(map: BattleMapConfig): {
    lights: readonly MapLight[];
    walls: readonly string[];
} {
    return { lights: lightsOf(map), walls: [...wallsOf(map)] };
}

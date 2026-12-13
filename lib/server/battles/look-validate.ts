import { API_ERRORS } from '@/lib/constants/api-errors';
import { lightsOutsideMap, lookOutsideMap } from '@/lib/utils/battle/look/bounds';
import { rejectAction } from '@/lib/utils/battle/store';
import type { BattleMapConfig, MapLight, MapLook } from '@/types/battle-grid';

type Size = Pick<BattleMapConfig, 'cols' | 'rows'>;

export function assertLightsInMap(
    map: Size,
    lights: readonly MapLight[] | undefined,
    reason: string = API_ERRORS.BATTLE_LOOK_OUTSIDE
): void {
    if (lightsOutsideMap(map, lights)) rejectAction(reason);
}

export function assertLookInMap(
    map: Size,
    look: MapLook | null | undefined,
    reason: string = API_ERRORS.BATTLE_LOOK_OUTSIDE
): void {
    if (lookOutsideMap(map, look)) rejectAction(reason);
}

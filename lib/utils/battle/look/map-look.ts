import type { BattleMapConfig, MapLook } from '@/types/battle-grid';

export const mapLookOf = (
    map: Pick<BattleMapConfig, 'look' | 'maze'>
): MapLook | undefined => map.look ?? map.maze?.look;

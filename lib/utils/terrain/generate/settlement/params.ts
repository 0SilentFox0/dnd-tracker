import { DEFAULT_SETTLEMENT_SIZE, type SettlementSizeId } from '@/lib/constants/terrain/settlement';
import type { SettlementKind } from '@/types/maps/terrain';

export interface LocationGenParams {
    kind: SettlementKind;
    size: SettlementSizeId;
    wall: boolean;
    river: boolean;
    coast: boolean;
    terrainOnly: boolean;
}

export const DEFAULT_LOCATION_PARAMS: LocationGenParams = {
    kind: 'village',
    size: DEFAULT_SETTLEMENT_SIZE.village,
    wall: true,
    river: true,
    coast: false,
    terrainOnly: false,
};

export const NAME_PARTS = { prefix: 14, suffix: 5 };

/** What a settlement can be called, in the language of the page: the generator joins one prefix and one suffix. */
export interface SettlementNames {
    prefix: string[];
    suffix: string[];
    subtitle: string;
}

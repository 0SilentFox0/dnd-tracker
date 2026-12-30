'use client';

import { createContext, useContext } from 'react';

import {
    HUD_PARTS,
    type HudPartId,
    type HudPartsBlock,
} from '@/lib/constants/battle/hud';
import {
    arrangeParts,
    type HudParts,
} from '@/lib/utils/common/hud-layout/parts';

/** The content of the blocks: the stored one in battle, the draft in the editor */
export const HudPartsContext = createContext<HudParts | undefined>(undefined);

export function useHudParts<B extends HudPartsBlock>(block: B) {
    const parts = useContext(HudPartsContext);

    return arrangeParts<HudPartId<B>>(HUD_PARTS[block], parts?.[block]);
}

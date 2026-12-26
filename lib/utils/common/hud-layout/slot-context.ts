'use client';

import { createContext, useContext } from 'react';

import type { HudSize } from '@/lib/utils/common/hud-layout';

export interface HudSlotValue {
    side: 'left' | 'right' | 'top' | 'bottom';
    flow: 'row' | 'col';
    px: HudSize;
}

export const HudSlotContext = createContext<HudSlotValue | null>(null);

/** Here and not in components: lib hooks ask it which place they are drawn in. null = outside the grid */
export const useHudSlot = () => useContext(HudSlotContext);

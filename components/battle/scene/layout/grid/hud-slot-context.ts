'use client';

import { createContext, useContext } from 'react';

import type { HudSize } from '@/types/battle/interface';

export interface HudSlotValue {
    side: 'left' | 'right' | 'top' | 'bottom';
    flow: 'row' | 'col';
    px: HudSize;
}

export const HudSlotContext = createContext<HudSlotValue | null>(null);

/** null outside the grid */
export const useHudSlot = () => useContext(HudSlotContext);

export interface HudHost {
    el: HTMLElement;
    value: HudSlotValue;
}

/** Hosts for what lives elsewhere in the tree; null = no grid, an empty entry = host not mounted yet */
export interface HudSlotTargets {
    tools?: HudHost | null;
    palette?: HudHost | null;
    dm?: HudHost | null;
    check?: HTMLElement | null;
}

export type HudHostId = 'tools' | 'palette' | 'dm';

export const HudSlotTargetsContext = createContext<HudSlotTargets | null>(null);

export const useHudSlotTargets = () => useContext(HudSlotTargetsContext);

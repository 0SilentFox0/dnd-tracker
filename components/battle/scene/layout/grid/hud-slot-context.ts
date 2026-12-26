'use client';

import { createContext, useContext } from 'react';

import type { HudBlockId, HudSize } from '@/types/battle/interface';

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
    /** the box of the turn block: its content is portaled from outside the slot */
    turn?: HudSlotValue | null;
    /** the timer has a block of its own */
    timer?: boolean;
}

export type HudHostId = 'tools' | 'palette' | 'dm';

export const HudSlotTargetsContext = createContext<HudSlotTargets | null>(null);

export const useHudSlotTargets = () => useContext(HudSlotTargetsContext);

export interface HudPanels {
    /** blocks without a place that open from the menu */
    listed: readonly HudBlockId[];
    open: (id: HudBlockId) => void;
}

export const HudPanelsContext = createContext<HudPanels | null>(null);

export const useHudPanels = () => useContext(HudPanelsContext);

'use client';

import { createContext, useContext } from 'react';

import type { HudSize } from '@/lib/utils/common/hud-layout';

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

/** Hosts for what lives elsewhere in the tree, keyed by block; null = no grid. Each screen types its own shape. */
export const HudTargetsContext = createContext<object | null>(null);

export interface HudPanels<Id extends string = string> {
    /** blocks without a place that open from the menu */
    listed: readonly Id[];
    open(id: Id): void;
}

export const HudPanelsContext = createContext<HudPanels | null>(null);

export const useHudPanels = () => useContext(HudPanelsContext);

'use client';

import { createContext, useContext } from 'react';

import type { HudSlotValue } from '@/lib/utils/common/hud-layout/slot-context';

export {
    HudSlotContext,
    type HudSlotValue,
    useHudSlot,
} from '@/lib/utils/common/hud-layout/slot-context';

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

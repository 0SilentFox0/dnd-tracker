'use client';

import { type Context, useContext } from 'react';

import {
    type HudHost,
    type HudPanels as AnyHudPanels,
    type HudSlotValue,
    HudTargetsContext,
    useHudPanels as useAnyHudPanels,
} from '@/components/common/hud-grid/hud-slot-context';
import type { HudBlockKey } from '@/types/battle/interface';

export {
    type HudHost,
    HudSlotContext,
    type HudSlotValue,
    useHudSlot,
} from '@/components/common/hud-grid/hud-slot-context';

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

export const HudSlotTargetsContext =
    HudTargetsContext as Context<HudSlotTargets | null>;

export const useHudSlotTargets = () => useContext(HudSlotTargetsContext);

export type HudPanels = AnyHudPanels<HudBlockKey>;

export const useHudPanels = () => useAnyHudPanels() as HudPanels | null;

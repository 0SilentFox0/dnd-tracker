'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import {
    type HudHostId,
    HudSlotContext,
    useHudSlotTargets,
} from './hud-slot-context';

/** Inline outside the grid; inside it, drawn in the block's slot */
export function InHudHost({
    id,
    phone,
    children,
}: {
    id: HudHostId;
    phone?: boolean;
    children: ReactNode;
}) {
    const targets = useHudSlotTargets();

    if (!targets || phone) return children;

    const host = targets[id];

    return host
        ? createPortal(
              <HudSlotContext value={host.value}>{children}</HudSlotContext>,
              host.el
          )
        : null;
}

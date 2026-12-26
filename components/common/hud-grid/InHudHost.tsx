'use client';

import { type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';

import {
    type HudHost,
    HudSlotContext,
    HudTargetsContext,
} from './hud-slot-context';

/** Inline outside the grid; inside it, drawn in the block's slot */
export function InHudHost({
    id,
    inline,
    children,
}: {
    id: string;
    inline?: boolean;
    children: ReactNode;
}) {
    const targets = useContext(HudTargetsContext) as Partial<
        Record<string, HudHost | null>
    > | null;

    if (!targets || inline) return children;

    const host = targets[id];

    return host
        ? createPortal(
              <HudSlotContext value={host.value}>{children}</HudSlotContext>,
              host.el
          )
        : null;
}

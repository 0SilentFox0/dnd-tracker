'use client';

import { type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';

import {
    type HudHost,
    HudSlotContext,
    HudTargetsContext,
} from './hud-slot-context';

import { copyOf } from '@/lib/utils/common/hud-layout/copies';

/** Inline outside the grid; inside it, drawn in the block's slot */
export function InHudHost({
    id,
    inline,
    copy,
    children,
}: {
    id: string;
    inline?: boolean;
    /** drawn in the slot of the block's copy, when there is one */
    copy?: ReactNode;
    children: ReactNode;
}) {
    const targets = useContext(HudTargetsContext) as Partial<
        Record<string, HudHost | null>
    > | null;

    if (!targets || inline) return children;

    const portal = (key: string, node: ReactNode) => {
        const host = targets[key];

        return host
            ? createPortal(
                  <HudSlotContext value={host.value}>{node}</HudSlotContext>,
                  host.el,
                  key
              )
            : null;
    };

    if (copy === undefined) return portal(id, children);

    const second = copyOf(id);

    return (
        <>
            {portal(id, children)}
            {portal(second, copy)}
        </>
    );
}

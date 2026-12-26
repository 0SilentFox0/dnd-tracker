'use client';

import type { ReactNode } from 'react';
import { useMemo } from 'react';

import { HudSlotContext, type HudSlotValue } from './hud-slot-context';

import { HUD_ZONES } from '@/lib/constants/battle/hud';
import type { Rect } from '@/lib/utils/battle/hud-layout';
import type { HudBlockId, HudZone } from '@/types/battle/interface';

const SIDES = { l: 'left', r: 'right', t: 'top', b: 'bottom' } as const;

const ALIGN = { 0: 'flex-start', 0.5: 'center', 1: 'flex-end' } as const;

export function HudSlot({
    id,
    zone,
    px,
    hidden,
    veiled,
    overlay,
    children,
}: {
    id: HudBlockId;
    zone: HudZone;
    px: Rect;
    hidden?: boolean;
    /** not seen but still laid out */
    veiled?: boolean;
    overlay?: boolean;
    children: ReactNode;
}) {
    const { ax, ay } = HUD_ZONES[zone];

    const side = SIDES[zone[0] as keyof typeof SIDES];

    const value = useMemo<HudSlotValue>(
        () => ({
            side,
            flow: px.h > px.w ? 'col' : 'row',
            px: { w: px.w, h: px.h },
        }),
        [side, px.w, px.h]
    );

    return (
        <div
            data-hud-slot={id}
            data-side={side}
            data-overlay={overlay || undefined}
            hidden={hidden}
            className={veiled ? 'hud-slot-cell invisible' : 'hud-slot-cell'}
            style={{
                left: px.x,
                top: px.y,
                width: px.w,
                height: px.h,
                alignItems: ALIGN[ax],
                justifyContent: ALIGN[ay],
            }}
        >
            <HudSlotContext value={value}>{children}</HudSlotContext>
        </div>
    );
}

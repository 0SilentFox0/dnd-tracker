'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useMemo } from 'react';

import { HudSlotContext, type HudSlotValue } from './hud-slot-context';

import './hud-grid.css';
import {
    HUD_ZONES,
    type HudPlacedBlock,
    type HudZone,
    type Rect,
} from '@/lib/utils/common/hud-layout';

const SIDES = { l: 'left', r: 'right', t: 'top', b: 'bottom' } as const;

const ALIGN = { 0: 'flex-start', 0.5: 'center', 1: 'flex-end' } as const;

export function HudSlot({
    id,
    zone,
    px,
    look,
    state = {},
    row,
    children,
}: {
    id: string;
    zone: HudZone;
    px: Rect;
    /** per-block spacing and style; without it the markup carries none of it */
    look?: Pick<HudPlacedBlock, 'pad' | 'style' | 'bare'>;
    /** `veiled` is not seen but still laid out */
    state?: { hidden?: boolean; veiled?: boolean; overlay?: boolean };
    /** a second tile stands beside the block instead of under it */
    row?: boolean;
    children: ReactNode;
}) {
    const { ax, ay } = HUD_ZONES[zone];

    const { hidden, veiled, overlay } = state;

    const side = SIDES[zone[0] as keyof typeof SIDES];

    const style = look?.style;

    const pad = look?.pad ?? 0;

    const scale = (style?.scale ?? 100) / 100;

    // what the content has to lay out in, in its own unzoomed pixels
    const w = (px.w - 2 * pad) / scale;

    const h = (px.h - 2 * pad) / scale;

    const portrait = style?.avatar && style.avatar / 100;

    const value = useMemo<HudSlotValue>(
        () => ({
            side,
            flow: h > w ? 'col' : 'row',
            px: { w, h },
            ...(portrait && { portrait }),
        }),
        [side, w, h, portrait]
    );

    const boxed = pad > 0 || scale !== 1;

    const backed =
        look?.bare && (style?.frame === 'thin' || style?.frame === 'ornate');

    return (
        <div
            data-hud-slot={id}
            data-side={side}
            data-overlay={overlay || undefined}
            data-frame={style?.frame}
            data-bg={style?.bg !== undefined || undefined}
            data-font={style?.font}
            data-text={style?.text}
            hidden={hidden}
            className={veiled ? 'hud-slot-cell invisible' : 'hud-slot-cell'}
            style={{
                left: px.x,
                top: px.y,
                width: px.w,
                height: px.h,
                alignItems: ALIGN[row ? ay : ax],
                justifyContent: ALIGN[row ? ax : ay],
                ...(row && { flexDirection: 'row', gap: '0.375rem' }),
                ...(style?.bg !== undefined &&
                    ({ '--slot-bg': `${style.bg}%` } as CSSProperties)),
                ...(style?.text !== undefined &&
                    ({
                        '--hud-text-scale': style.text / 100,
                    } as CSSProperties)),
            }}
        >
            {backed && <div aria-hidden className="hud-slot-backing" />}
            <HudSlotContext value={value}>
                {/* always there, or toggling it would remount the content */}
                <div
                    className="hud-slot-body"
                    style={
                        boxed
                            ? {
                                  padding: pad / scale || undefined,
                                  zoom: scale === 1 ? undefined : scale,
                              }
                            : { display: 'contents' }
                    }
                >
                    {children}
                </div>
            </HudSlotContext>
        </div>
    );
}

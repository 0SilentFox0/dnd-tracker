'use client';

import {
    HUD_COLS,
    HUD_PADDING_PX,
    HUD_ROWS,
    type HudSize,
} from '@/lib/utils/common/hud-layout';

const LINE = 'color-mix(in srgb, var(--palette-art-ink) 18%, transparent)';

const lines = (to: 'right' | 'bottom', count: number) =>
    `repeating-linear-gradient(to ${to}, ${LINE} 0 1px, transparent 1px calc(100% / ${count}))`;

const AXIS =
    'absolute border-dashed border-[color-mix(in_srgb,var(--palette-art-ink)_45%,transparent)]';

/** Drawn in window pixels, so that the lines stay one pixel wide at any scale */
export function StageGuides({
    scale,
    show,
    at,
}: {
    scale: number;
    show: { grid: boolean; guides: boolean };
    /** the selected block, in screen pixels */
    at?: HudSize & { x: number; y: number };
}) {
    return (
        <div aria-hidden className="pointer-events-none absolute inset-0">
            {show.grid && (
                <div
                    data-testid="stage-grid"
                    className="absolute border-b border-r"
                    style={{
                        inset: HUD_PADDING_PX * scale,
                        borderColor: LINE,
                        backgroundImage: `${lines('right', HUD_COLS)}, ${lines('bottom', HUD_ROWS)}`,
                    }}
                />
            )}
            {show.guides && (
                <div data-testid="stage-guides">
                    <div className={`${AXIS} inset-y-0 left-1/2 border-l`} />
                    <div className={`${AXIS} inset-x-0 top-1/2 border-t`} />
                    {at &&
                        [at.x, at.x + at.w].map((x, i) => (
                            <div
                                key={`x${i}`}
                                className={`${AXIS} inset-y-0 border-l`}
                                style={{ left: x * scale }}
                            />
                        ))}
                    {at &&
                        [at.y, at.y + at.h].map((y, i) => (
                            <div
                                key={`y${i}`}
                                className={`${AXIS} inset-x-0 border-t`}
                                style={{ top: y * scale }}
                            />
                        ))}
                </div>
            )}
        </div>
    );
}

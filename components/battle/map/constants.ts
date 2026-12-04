export const PULSE_STEP_MS = 130;

export const PORTRAIT_SHARE = 0.7;

export const PORTRAIT_DROP = 0.08;

export const PHONE_PORTRAIT_SHARE = 0.98;

export const PHONE_PORTRAIT_DROP = 0.01;

export const HP_LINE_LIFT = 0.1;

// multi-cell tokens centre the portrait on their footprint and tuck the HP line under it
export function portraitLayout(cells: number, phone: boolean) {
    if (phone)
        return {
            share: PHONE_PORTRAIT_SHARE,
            drop: PHONE_PORTRAIT_DROP,
            hpLift: HP_LINE_LIFT,
        };

    return cells > 1
        ? { share: 0.8, drop: 0.08, hpLift: 0.02 }
        : { share: PORTRAIT_SHARE, drop: PORTRAIT_DROP, hpLift: HP_LINE_LIFT };
}

export const RANGED_HINT_DOT_RATIO = 0.18;

export const RANGED_HINT_LABEL_OFFSET_RATIO = 0.45;

export const RANGED_HINT_LABEL_SIZE_RATIO = 0.32;

export const STROKE_COLORS = {
    pendingFill: 'rgba(242,193,78,.22)',
    fill: 'rgba(242,193,78,.35)',
    stroke: '#f2c14e',
} as const;

export const TEMPLATE_COLORS = {
    fill: 'rgba(168,120,255,.3)',
    stroke: '#c4a6ff',
    aimFill: 'rgba(200,176,255,.5)',
    aimStroke: '#efe6ff',
} as const;

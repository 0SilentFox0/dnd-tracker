'use client';

import { useMemo } from 'react';

import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import { useUiLayout } from '@/lib/hooks/battle-interface';
import { useElementSize } from '@/lib/hooks/common/measure/useElementSize';
import { checkSpot } from '@/lib/utils/battle/hud-check-spot';
import {
    type HudViewer,
    type Rect,
    resolveHud,
} from '@/lib/utils/battle/hud-layout';
import type { HudBlockId, HudBlocks } from '@/types/battle/interface';

// what stays reachable from the menu when switched off
const OFF_PANELS: readonly HudBlockId[] = ['dm', 'log', 'call'];

// the right side sheet: 340px plus its margin
const SHEET_W = 352;

const EYE = 44;

// the folded roll with the waiting banner; it grows upwards out of its host
const CHECK_BAR_H = 128;

function sheetInsets(
    rects: Rect[],
    box: { w: number; h: number }
): { top?: number; bottom?: number } {
    const near = rects.filter((r) => r.x + r.w > box.w - SHEET_W);

    const upper = near.filter((r) => r.y + r.h / 2 < box.h / 2);

    const lower = near.filter((r) => r.y + r.h / 2 >= box.h / 2);

    return {
        top: upper.length
            ? Math.max(...upper.map((r) => r.y + r.h)) + 8
            : undefined,
        bottom: lower.length
            ? box.h - Math.min(...lower.map((r) => r.y)) + 8
            : undefined,
    };
}

/** How much of the sheet's foot the check bar can cover */
function sheetClear(
    check: Rect,
    bottom: number | undefined,
    box: { w: number; h: number }
): number | undefined {
    if (check.x + check.w <= box.w - SHEET_W) return undefined;

    const over =
        box.h - (bottom ?? 12) - (check.y + check.h - CHECK_BAR_H);

    return over > 0 ? over : undefined;
}

function gridFor(
    blocks: HudBlocks,
    viewer: HudViewer,
    box: { w: number; h: number }
) {
    const hud = resolveHud(blocks, viewer, box);

    if (!hud) return null;

    const rects = Object.values(hud.placed).map((p) => p.px);

    const eye = { x: box.w - EYE, y: box.h - EYE, w: EYE, h: EYE };

    const off = OFF_PANELS.filter((id) => {
        const { audience } = HUD_BLOCKS[id];

        return blocks[id] === null && (audience === 'all' || audience === viewer);
    });

    const w = Math.min(392, box.w - 24);

    const h = Math.min(480, box.h - 120);

    const fixed = (['topbar', 'menu', 'dock'] as const).flatMap((id) => {
        const at = hud.placed[id];

        return at ? [at.px] : [];
    });

    const check = checkSpot(
        hud.placed.dock?.px ?? eye,
        [...rects, eye],
        box
    );

    const sheet = sheetInsets(fixed, box);

    return {
        hud,
        panels: [...hud.folded, ...off],
        // music switched off still plays and asks for a tap when it must
        audioOff: viewer === 'player' && blocks.audio === null,
        overlay: { x: (box.w - w) / 2, y: (box.h - h) / 2, w, h },
        check,
        sheet: { ...sheet, clear: sheetClear(check, sheet.bottom, box) },
    };
}

/** `grid` null = the screen without a layout */
export function useHudGrid(
    campaignId: string,
    viewer: HudViewer,
    active: boolean
) {
    const blocks = useUiLayout(campaignId).layout?.battle?.blocks;

    const { ref: rootRef, size } = useElementSize<HTMLDivElement>({
        enabled: active && !!blocks,
    });

    const grid = useMemo(
        () =>
            active && blocks && size.width > 0
                ? gridFor(blocks, viewer, { w: size.width, h: size.height })
                : null,
        [active, blocks, viewer, size.width, size.height]
    );

    return { rootRef, grid };
}

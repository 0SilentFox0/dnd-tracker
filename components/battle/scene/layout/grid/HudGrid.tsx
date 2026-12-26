'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import '@/components/battle/hud/hud-grid.css';
import { HudGrid as SharedHudGrid } from '@/components/common/hud-grid/HudGrid';
import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import { useHudAllHidden, type useHudGrid } from '@/lib/hooks/battle';
import type { HudBlockId } from '@/types/battle/interface';

const IDS = Object.keys(HUD_BLOCKS) as HudBlockId[];

type Grid = NonNullable<ReturnType<typeof useHudGrid>['grid']>;

export function HudGrid({
    grid,
    blocks,
    bindCheck,
}: {
    grid: Grid;
    /** a block with no node is not drawn; `menu` also gets the panels tile */
    blocks: Partial<Record<HudBlockId, ReactNode>>;
    bindCheck: (el: HTMLDivElement | null) => void;
}) {
    const t = useTranslations('battleInterface');

    const allHidden = useHudAllHidden();

    const { check } = grid;

    return (
        <SharedHudGrid
            ids={IDS}
            placed={grid.hud.placed}
            blocks={blocks}
            panels={{
                listed: grid.panels,
                host: 'menu',
                overlay: grid.overlay,
                nameOf: (id) => t(`blocks.${id}`),
                labels: {
                    button: t('panels.button'),
                    close: t('panels.close'),
                },
            }}
            // the turn block stays laid out under H: an open roll hangs on it
            hide={{ all: allHidden, keepLaidOut: 'dock' }}
        >
            <div
                ref={bindCheck}
                data-hud-check=""
                style={{
                    left: check.x,
                    top: check.y,
                    width: check.w,
                    height: check.h,
                }}
            />
        </SharedHudGrid>
    );
}

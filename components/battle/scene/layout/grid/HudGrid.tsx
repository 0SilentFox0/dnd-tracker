'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import '@/components/battle/hud/hud-grid.css';
import { HudGrid as SharedHudGrid } from '@/components/common/hud-grid/HudGrid';
import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import { useHudAllHidden, type useHudGrid } from '@/lib/hooks/battle';
import { copyOf, keyName } from '@/lib/utils/common/hud-layout';
import type { HudBlockId, HudBlockKey } from '@/types/battle/interface';

const BASE_IDS = Object.keys(HUD_BLOCKS) as HudBlockId[];

const IDS: HudBlockKey[] = [
    ...BASE_IDS,
    ...BASE_IDS.filter((id) => HUD_BLOCKS[id].copy).map(copyOf),
];

type Grid = NonNullable<ReturnType<typeof useHudGrid>['grid']>;

export function HudGrid({
    grid,
    blocks,
    bindCheck,
}: {
    grid: Grid;
    /** a block with no node is not drawn; `menu` also gets the panels tile */
    blocks: Partial<Record<HudBlockKey, ReactNode>>;
    bindCheck: (el: HTMLDivElement | null) => void;
}) {
    const t = useTranslations('battleInterface');

    const allHidden = useHudAllHidden();

    const { check } = grid;

    const nameOf = (key: HudBlockKey) =>
        keyName<HudBlockId>(
            key,
            (id) => t(`blocks.${id}`),
            (name) => t('copyName', { name })
        );

    return (
        <SharedHudGrid
            ids={IDS}
            placed={grid.hud.placed}
            blocks={blocks}
            panels={{
                listed: grid.panels,
                host: 'menu',
                overlay: grid.overlay,
                nameOf,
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

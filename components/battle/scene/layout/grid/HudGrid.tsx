'use client';

import { type ReactNode, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { FoldedPanels } from './FoldedPanels';
import { HudPanelsContext } from './hud-slot-context';
import { HudSlot } from './HudSlot';

import '@/components/battle/hud/hud-grid.css';
import { HUD_FRAME_PANEL, HudButton } from '@/components/hud';
import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import { useHudAllHidden, type useHudGrid } from '@/lib/hooks/battle';
import { useEscape } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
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
    const t = useTranslations('battleInterface.panels');

    const allHidden = useHudAllHidden();

    const [picked, setPicked] = useState<HudBlockId | null>(null);

    const listed = grid.panels.filter((id) => blocks[id] != null);

    const open = picked && listed.includes(picked) ? picked : null;

    useEscape(!!open, () => setPicked(null));

    const { check, overlay } = grid;

    const panels = useMemo(
        () => ({ listed: grid.panels, open: setPicked }),
        [grid.panels]
    );

    return (
        <HudPanelsContext value={panels}>
        <div data-hud-grid="">
            {IDS.map((id) => {
                const at = grid.hud.placed[id];

                const panel = !at && listed.includes(id);

                if (!blocks[id] || !(at || panel)) return null;

                // the turn block stays laid out under H: an open roll hangs on it
                const keep = id === 'dock';

                return (
                    <HudSlot
                        key={id}
                        id={id}
                        zone={at?.zone ?? 'r2'}
                        px={at?.px ?? overlay}
                        hidden={panel ? open !== id : !keep && allHidden}
                        veiled={keep && allHidden}
                        overlay={panel}
                    >
                        {panel && (
                            <HudButton
                                className={cn(
                                    HUD_FRAME_PANEL,
                                    'pointer-events-auto mb-1 min-h-8 shrink-0 self-end px-3 text-sm whitespace-nowrap'
                                )}
                                onClick={() => setPicked(null)}
                            >
                                {t('close')}
                            </HudButton>
                        )}
                        {blocks[id]}
                        {id === 'menu' && listed.length > 0 && (
                            <FoldedPanels
                                ids={listed}
                                open={open}
                                onPick={setPicked}
                            />
                        )}
                    </HudSlot>
                );
            })}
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
        </div>
        </HudPanelsContext>
    );
}

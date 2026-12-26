'use client';

import type { ReactNode } from 'react';

import {
    type DockActions,
    type DockPanel,
    DockPlate,
    type DockStatus,
} from './DockPlate';

import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import {
    ActionButtonDefs,
    HUD_FRAME_PANEL,
    HudButton,
} from '@/components/hud';
import { useHudBlock } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
import type { TurnFlowState } from '@/lib/utils/battle/flows';

const FRAME = cn(
    HUD_FRAME_PANEL,
    'mb-2 w-[460px] max-w-full self-end overflow-hidden px-6 pt-3 pb-6 text-base break-words empty:hidden'
);

export function ActionDock({
    status,
    economy,
    move,
    turn,
    on,
    panel,
    children,
}: {
    status: DockStatus;
    economy: { bonusAction: boolean; reaction: boolean };
    move?: { used: number; max: number };
    turn: {
        phase: TurnFlowState['phase'];
        /** what waits for the player inside the folded panel */
        notice?: string;
        /** shown apart while the dock is folded */
        pinned?: ReactNode;
    };
    on: DockActions;
    panel?: DockPanel;
    children?: ReactNode;
}) {
    const { phase, notice, pinned } = turn;

    const { collapsed, toggle } = useHudBlock('dock');

    const width = useHudSlot()?.px.w;

    // the countdown ends the turn by itself, so it must stay in sight
    const folded = collapsed && phase !== 'countdown';

    return (
        <div
            data-slot="action-dock"
            data-tight={(!!width && width >= 440 && width < 640) || undefined}
            className="pointer-events-none relative flex w-fit max-w-full flex-col items-end *:pointer-events-auto"
        >
            <ActionButtonDefs />
            {children && (
                <div className={cn(FRAME, folded && 'hidden')}>
                    {children}
                </div>
            )}
            {folded && pinned && <div className={FRAME}>{pinned}</div>}
            <div role="status" className="self-end">
                {folded && notice && (
                    <HudButton
                        type="button"
                        aria-expanded={false}
                        onClick={toggle}
                        className={`${HUD_FRAME_PANEL} hud-sc mb-2 min-h-10 px-4 py-2 text-base tracking-[.08em]`}
                    >
                        {notice}
                    </HudButton>
                )}
            </div>
            {phase === 'acting' && (
                <DockPlate
                    status={status}
                    economy={economy}
                    move={move}
                    compact={collapsed || (!!width && width < 440)}
                    keepEnd={!!width}
                    on={on}
                    panel={panel}
                />
            )}
        </div>
    );
}

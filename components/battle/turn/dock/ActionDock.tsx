'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Flag, Shield } from 'lucide-react';

import { ActionsPopover } from './ActionsPopover';
import { DockCell } from './DockCell';
import { MoveBar } from './MoveBar';

import {
    ActionButtonDefs,
    HUD_FRAME_DOCK,
    HUD_FRAME_NEXT,
    HUD_FRAME_PANEL,
    HudButton,
} from '@/components/hud';
import { actionIcon } from '@/components/hud/icons/battle';
import { useHudBlock } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
import type { TurnFlowState } from '@/lib/utils/battle/flows';

export type DockStatus = {
    actionUsed: boolean;
    bonusAvailable: boolean;
    reactionAvailable: boolean | null;
    exhausted: boolean;
};

function ActionHexFrame() {
    return (
        <svg viewBox="0 0 148 148" aria-hidden className="hud-act-frame">
            <path className="af-ray" d="M74 -22V14M74 134v36" />
            <ellipse className="af-glow" cx="74" cy="74" rx="62" ry="58" />
            <path
                className="af-brace"
                d="M30 37 44 12h60l14 25M30 111l14 25h60l14-25"
            />
            <path className="af-edge" d="M10 74 42 20h64l32 54-32 54H42z" />
            <path className="af-core" d="M10 74 42 20h64l32 54-32 54H42z" />
            <path className="af-out" d="M10 74 42 20h64l32 54-32 54H42z" />
            <path className="af-in" d="M21 74 48 29h52l27 45-27 45H48z" />
            <path className="af-hair" d="M28 74 52 35h44l24 39-24 39H52z" />
            <path
                className="af-gem"
                d="M10 68l5 6-5 6-5-6zM138 68l5 6-5 6-5-6z"
            />
            <path
                className="af-chev"
                d="M60 17 74 3l14 14-14-6zM60 131l14 14 14-14-14 6z"
            />
        </svg>
    );
}

export function ActionDock({
    status,
    economy,
    move,
    phase,
    on,
    panel,
    notice,
    children,
}: {
    status: DockStatus;
    economy: { bonusAction: boolean; reaction: boolean };
    move?: { used: number; max: number };
    phase: TurnFlowState['phase'];
    on: { actions(): void; end(): void };
    panel?: {
        open: boolean;
        onOpenChange(open: boolean): void;
        title?: string;
        content: ReactNode;
    };
    /** what waits for the player inside the folded panel */
    notice?: string;
    children?: ReactNode;
}) {
    const t = useTranslations('battle.dock');

    const { collapsed, toggle } = useHudBlock('dock');

    // the countdown ends the turn by itself, so it must stay in sight
    const folded = collapsed && phase !== 'countdown';

    const spentLabel = t('spent');

    const { exhausted } = status;

    const cells = [
        {
            key: 'action',
            icon: actionIcon.attack,
            label: t('action'),
            spent: status.actionUsed,
        },
        ...(economy.bonusAction
            ? [
                  {
                      key: 'bonus',
                      icon: actionIcon.bonus,
                      label: t('bonus'),
                      spent: !status.bonusAvailable,
                  },
              ]
            : []),
        ...(economy.reaction && status.reactionAvailable !== null
            ? [
                  {
                      key: 'reaction',
                      icon: Shield,
                      label: t('reaction'),
                      spent: !status.reactionAvailable,
                  },
              ]
            : []),
    ];

    const left = move ? Math.max(0, Math.floor(move.max - move.used + 1e-6)) : 0;

    const actionsButton = (
        <HudButton
            type="button"
            data-ux-tile
            onClick={on.actions}
            data-tour={panel?.open ? undefined : 'battle.turn-controls'}
            data-exhausted={exhausted || undefined}
            aria-label={t('actions')}
            className="hud-act group pointer-coarse:min-h-0"
        >
            <ActionHexFrame />
            <span aria-hidden className="hud-act-label hud-sc">
                {t('actions')}
            </span>
        </HudButton>
    );

    const button = panel ? (
        <ActionsPopover
            open={panel.open}
            onOpenChange={panel.onOpenChange}
            anchor={actionsButton}
            title={panel.title}
        >
            {panel.content}
        </ActionsPopover>
    ) : (
        actionsButton
    );

    return (
        <div
            data-slot="action-dock"
            className="pointer-events-none relative flex w-fit max-w-full flex-col items-end *:pointer-events-auto"
        >
            <ActionButtonDefs />
            {children && (
                <div
                    className={cn(
                        HUD_FRAME_PANEL,
                        'mb-2 w-[460px] max-w-full self-end overflow-hidden px-6 pt-3 pb-6 text-base break-words empty:hidden',
                        folded && 'hidden'
                    )}
                >
                    {children}
                </div>
            )}
            {folded && notice && (
                <HudButton
                    type="button"
                    onClick={toggle}
                    className={`${HUD_FRAME_PANEL} hud-sc mb-2 min-h-10 self-end px-4 py-2 text-base tracking-[.08em]`}
                >
                    {notice}
                </HudButton>
            )}
            {phase === 'acting' && (
                <div
                    className="hud-dock"
                    data-compact={collapsed || undefined}
                >
                    {collapsed ? (
                        <div className={`${HUD_FRAME_DOCK} hud-dock-mini`}>
                            {cells.map((c) => (
                                <u
                                    key={c.key}
                                    data-spent={c.spent || undefined}
                                    title={c.label}
                                />
                            ))}
                            {move && <b>{left}</b>}
                        </div>
                    ) : (
                        <div className="flex flex-col items-end">
                            <HudButton
                                type="button"
                                onClick={on.end}
                                data-exhausted={exhausted || undefined}
                                className={`${HUD_FRAME_NEXT} hud-dock-end hud-sc tracking-[.06em]`}
                            >
                                <Flag aria-hidden />
                                {t('endTurn')}
                            </HudButton>
                            <div className={`${HUD_FRAME_DOCK} hud-dock-plate`}>
                                {cells.map(({ key, ...cell }) => (
                                    <DockCell
                                        key={key}
                                        spentLabel={spentLabel}
                                        {...cell}
                                    />
                                ))}
                                {move && <MoveBar {...move} />}
                            </div>
                        </div>
                    )}
                    {button}
                </div>
            )}
        </div>
    );
}

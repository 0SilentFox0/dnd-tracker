'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Flag, Shield } from 'lucide-react';

import { ActionsPopover } from './ActionsPopover';
import { BudgetPips } from './BudgetPips';
import { DockCell } from './DockCell';
import { MoveBar } from './MoveBar';

import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HUD_FRAME_DOCK, HUD_FRAME_NEXT, HudButton } from '@/components/hud';
import { actionIcon } from '@/components/hud/icons/battle';
import { dockForm } from '@/lib/utils/battle/hud-layout';
import type { DockBudget } from '@/lib/utils/battle/view/dock/dock-status';
import { MAIN_BUDGET, MINOR_BUDGET } from '@/lib/utils/rules/action-budgets/ids';

export type DockStatus = {
    actionUsed: boolean;
    bonusAvailable: boolean;
    reactionAvailable: boolean | null;
    exhausted: boolean;
    /** replaces the action and bonus cells */
    budgets?: DockBudget[];
};

export type DockPanel = {
    open: boolean;
    onOpenChange(open: boolean): void;
    title?: string;
    content: ReactNode;
};

export type DockActions = { actions(): void; end(): void };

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

type CellIcon = ComponentProps<typeof DockCell>['icon'];

const BUDGET_ICONS: Record<string, CellIcon | undefined> = {
    [MAIN_BUDGET]: actionIcon.attack,
    [MINOR_BUDGET]: actionIcon.bonus,
};

const budgetCell = (
    t: ReturnType<typeof useTranslations<'battle.dock'>>,
    { id, name, color, left, max }: DockBudget
) => ({
    key: id,
    icon: BUDGET_ICONS[id] ?? actionIcon.ability,
    label: name || t(id === MINOR_BUDGET ? 'bonus' : 'action'),
    spent: left === 0,
    count: <BudgetPips left={left} max={max} color={color} />,
});

type Cell = {
    key: string;
    icon: CellIcon;
    label: string;
    spent: boolean;
    count?: ReactNode;
};

const flagCells = (
    t: ReturnType<typeof useTranslations<'battle.dock'>>,
    status: DockStatus,
    bonusAction: boolean
): Cell[] => [
    {
        key: 'action',
        icon: actionIcon.attack,
        label: t('action'),
        spent: status.actionUsed,
    },
    ...(bonusAction
        ? [
              {
                  key: 'bonus',
                  icon: actionIcon.bonus,
                  label: t('bonus'),
                  spent: !status.bonusAvailable,
              },
          ]
        : []),
];

const dockCells = (
    t: ReturnType<typeof useTranslations<'battle.dock'>>,
    status: DockStatus,
    economy: { bonusAction: boolean; reaction: boolean }
): Cell[] => [
    ...(status.budgets?.map((b) => budgetCell(t, b)) ??
        flagCells(t, status, economy.bonusAction)),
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

const Folded = ({ end, children }: { end: ReactNode; children: ReactNode }) =>
    end ? (
        <div className="flex flex-col items-end">
            {end}
            {children}
        </div>
    ) : (
        children
    );

function DockMini({ cells, left }: { cells: Cell[]; left?: number }) {
    return (
        <div className={`${HUD_FRAME_DOCK} hud-dock-mini`}>
            {cells.map((c) => (
                <u
                    key={c.key}
                    data-spent={c.spent || undefined}
                    title={c.label}
                />
            ))}
            {left !== undefined && <b>{left}</b>}
        </div>
    );
}

export function DockPlate({
    status,
    economy,
    move,
    compact: folded,
    keepEnd,
    on,
    panel,
}: {
    status: DockStatus;
    economy: { bonusAction: boolean; reaction: boolean };
    move?: { used: number; max: number };
    compact: boolean;
    /** the folded dock still ends the turn */
    keepEnd?: boolean;
    on: DockActions;
    panel?: DockPanel;
}) {
    const t = useTranslations('battle.dock');

    const slot = useHudSlot();

    const fit = slot && dockForm(slot.px);

    const compact = folded || !!fit?.compact;

    const spentLabel = t('spent');

    const { exhausted } = status;

    const cells = dockCells(t, status, economy);

    const left = move
        ? Math.max(0, Math.floor(move.max - move.used + 1e-6))
        : 0;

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

    const endButton = (
        <HudButton
            type="button"
            onClick={on.end}
            data-exhausted={exhausted || undefined}
            className={`${HUD_FRAME_NEXT} hud-dock-end hud-sc tracking-[.06em]`}
        >
            <Flag aria-hidden />
            {t('endTurn')}
        </HudButton>
    );

    return (
        <div
            className="hud-dock"
            data-float-bar="dock"
            data-compact={compact || undefined}
            data-tight={
                (!compact &&
                    (fit?.tight || (status.budgets?.length ?? 0) > 2)) ||
                undefined
            }
            data-height={fit && fit.height !== 'full' ? fit.height : undefined}
        >
            {compact ? (
                <Folded end={keepEnd && endButton}>
                    <DockMini cells={cells} left={move ? left : undefined} />
                </Folded>
            ) : (
                <div className="flex flex-col items-end">
                    {endButton}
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
    );
}

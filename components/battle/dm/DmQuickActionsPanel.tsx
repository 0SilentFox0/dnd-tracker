'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronLeft,
    ChevronsDown,
    ChevronsUp,
    ClipboardList,
    Dices,
    ListOrdered,
    type LucideIcon,
    RefreshCw,
    ScrollText,
    Sparkles,
    Trophy,
    UserPlus,
} from 'lucide-react';

import { InitiativeOrderDialog } from './dialogs/InitiativeOrderDialog';
import { ConditionsDialog } from './ConditionsDialog';
import { DmBattleLog } from './DmBattleLog';
import { DmParticipantRow } from './DmParticipantRow';
import { LegendaryActionDialog } from './LegendaryActionDialog';

import { BattlePlanEditor } from '@/components/battle/plan/BattlePlanEditor';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { HUD_SURFACE, HudButton, HudIconButton } from '@/components/hud';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { BattleStatus } from '@/lib/constants/battle';
import {
    type BattlePageDialogs,
    useBattleRules,
    useBattleScene,
    useDmParticipantActions,
} from '@/lib/hooks/battle';
import { reopenPlanItems, useBattlePlan } from '@/lib/hooks/battles';
import { cn } from '@/lib/utils';
import { isLiveScalable } from '@/lib/utils/battle/balance/live-scale';
import type { BattleParticipant } from '@/types/battle';

const PANEL_WIDTH = 320;

interface QuickActionProps {
    icon: LucideIcon;
    label: string;
    onClick: () => void;
    closeAfter?: () => void;
    tone?: string;
    title?: string;
    disabled?: boolean;
    badge?: number;
}

function QuickAction({
    icon: Icon,
    label,
    onClick,
    closeAfter,
    tone = 'text-hud-ink',
    title,
    disabled,
    badge,
}: QuickActionProps) {
    return (
        <HudButton
            type="button"
            className="hud-sc flex h-10 w-full items-center gap-2.5 border border-white/25 bg-black/55 px-3 text-left text-base text-[var(--ink)] transition-colors hover:border-hud-muted hover:bg-hud-panel-2"
            title={title}
            disabled={disabled}
            onClick={() => {
                onClick();
                closeAfter?.();
            }}
        >
            <Icon className={cn('size-4 shrink-0', tone)} />
            {label}
            {!!badge && (
                <span className="ml-auto rounded-sm bg-hud-accent px-1.5 text-xs font-bold text-hud-accent-ink">
                    {badge}
                </span>
            )}
        </HudButton>
    );
}

function PanelSection({
    title,
    className,
    children,
    'data-tour': dataTour,
}: {
    title: string;
    className?: string;
    children: ReactNode;
    'data-tour'?: string;
}) {
    return (
        <section className="pt-2" data-tour={dataTour}>
            <h4 className="hud-sc flex h-7 items-center border-b border-white/[.14] text-sm tracking-[.08em] text-[var(--hud-muted)]">
                {title}
            </h4>
            <div className={className}>{children}</div>
        </section>
    );
}

export interface DmQuickActionsPanelProps {
    dialogs: BattlePageDialogs;
    onOpenCastSpell: () => void;
    /** Controlled mode (mobile): the panel is opened from outside, no side tab */
    panel?: { open: boolean; onOpenChange: (open: boolean) => void };
}

export function DmQuickActionsPanel({
    dialogs,
    onOpenCastSpell,
    panel,
}: DmQuickActionsPanelProps) {
    const t = useTranslations('battleDm');

    const { battle, viewer, dmControl, actions } = useBattleScene();

    const { hpTerm } = useBattleRules();

    const [ownOpen, setOwnOpen] = useState(false);

    const [planOpen, setPlanOpen] = useState(false);

    const { pending: planPending } = useBattlePlan(battle.campaignId, battle.id);

    const open = panel ? panel.open : ownOpen;

    const setOpen = panel ? panel.onOpenChange : setOwnOpen;

    const closePanel = () => setOpen(false);

    const {
        row,
        refreshSources,
        randomUnits,
        conditions,
        systemConditions,
        legendary,
        initiative,
    } = useDmParticipantActions({
        onChangeHp: dialogs.hp.show,
        onDone: closePanel,
    });

    useEffect(() => {
        if (!open) return;

        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || e.defaultPrevented) return;

            e.preventDefault();

            setOpen(false);
        };

        document.addEventListener('keydown', onKey);

        return () => document.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    const SystemDialog = useSystemBattleUi().ConditionsDialog;

    if (!viewer.isDM || battle.status === BattleStatus.PREPARED) return null;

    const participants = (battle.initiativeOrder ?? []) as BattleParticipant[];

    const conditionSources = participants
        .filter((p) => p.basicInfo.id !== conditions.target?.basicInfo.id)
        .map((p) => ({ id: p.basicInfo.id, name: p.basicInfo.name }));

    const isActive = battle.status === BattleStatus.ACTIVE;

    const canScale = isActive && participants.some(isLiveScalable);

    return (
        <>
            {!panel && (
                <HudButton
                    type="button"
                    data-ux-tile
                    onClick={() => setOpen(true)}
                    className={cn(
                        'fixed top-1/2 right-0 z-50 flex h-24 w-10 -translate-y-1/2 items-center justify-center',
                        'border border-r-0 border-hud-line bg-hud-field/90 text-hud-ink shadow-[0_0_18px_rgba(0,0,0,.6)] hover:border-hud-muted',
                        'transition-all duration-200',
                        open && 'pointer-events-none opacity-0'
                    )}
                    data-tour="battle.dm-open"
                    aria-label={t('panel.open')}
                >
                    <ChevronLeft className="size-6" />
                </HudButton>
            )}

            <div
                inert={!open}
                className={cn(
                    HUD_SURFACE,
                    'fixed top-0 right-0 bottom-0 z-50 flex max-w-full flex-col',
                    'border-l border-hud-line bg-hud-field/[.97] shadow-[-12px_0_40px_rgba(0,0,0,.7)]',
                    'transition-transform duration-300 ease-out',
                    open ? 'translate-x-0' : 'translate-x-full'
                )}
                style={{ width: PANEL_WIDTH }}
            >
                <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-hud-rule px-4">
                    <span className="hud-sc text-base font-bold tracking-[.1em] text-hud-ink">
                        {t('panel.title')}
                    </span>
                    <HudIconButton
                        type="button"
                        tone="muted"
                        onClick={closePanel}
                        data-tour="battle.dm-close"
                        aria-label={t('panel.close')}
                    >
                        <ChevronLeft className="size-5 rotate-180" />
                    </HudIconButton>
                </div>

                <div className="flex-1 space-y-2 overflow-y-auto p-4">
                    <div data-tour="battle.dm-actions" className="space-y-2">
                        <QuickAction
                            icon={ScrollText}
                            label={
                                dialogs.log.open
                                    ? t('panel.logOpen')
                                    : t('panel.openLog')
                            }
                            onClick={dialogs.log.show}
                        />

                        {dialogs.log.open && (
                            <DmBattleLog
                                onClose={() => dialogs.log.setOpen(false)}
                            />
                        )}

                        <QuickAction
                            icon={UserPlus}
                            label={t('panel.addParticipant')}
                            onClick={dialogs.addParticipant.show}
                            closeAfter={closePanel}
                        />

                        <QuickAction
                            icon={Sparkles}
                            tone="text-[#8fd0e8]"
                            label={t('panel.castSpell')}
                            onClick={onOpenCastSpell}
                            closeAfter={closePanel}
                        />

                        {isActive && (
                            <QuickAction
                                icon={RefreshCw}
                                label={t('panel.refreshSources')}
                                disabled={refreshSources.isPending}
                                onClick={refreshSources.run}
                            />
                        )}

                        {isActive && (
                            <QuickAction
                                icon={Dices}
                                label={t('panel.randomUnits')}
                                disabled={
                                    !randomUnits.can || randomUnits.isPending
                                }
                                title={t('panel.randomUnitsHint')}
                                onClick={randomUnits.run}
                            />
                        )}

                        {isActive && (
                            <div
                                data-tour="battle.initiative-roll"
                                className="space-y-2"
                            >
                                <QuickAction
                                    icon={Dices}
                                    tone="text-[#8fd0e8]"
                                    label={t('panel.rollInitiative')}
                                    disabled={initiative.isRolling}
                                    onClick={initiative.roll}
                                />
                                <QuickAction
                                    icon={ListOrdered}
                                    label={t('panel.reorderInitiative')}
                                    onClick={initiative.openOrder}
                                />
                            </div>
                        )}

                        {canScale && (
                            <PanelSection
                                title={t('panel.enemyUnits')}
                                className="grid grid-cols-2 gap-2 pt-2"
                            >
                                <QuickAction
                                    icon={ChevronsUp}
                                    tone="text-hud-danger"
                                    label={t('panel.buff')}
                                    title={t(
                                        hpTerm === 'wounds'
                                            ? 'panel.buffHintWounds'
                                            : 'panel.buffHint'
                                    )}
                                    onClick={() =>
                                        actions.scaleUnits.mutate({
                                            direction: 'buff',
                                        })
                                    }
                                />
                                <QuickAction
                                    icon={ChevronsDown}
                                    tone="text-hud-good"
                                    label={t('panel.debuff')}
                                    title={t(
                                        hpTerm === 'wounds'
                                            ? 'panel.debuffHintWounds'
                                            : 'panel.debuffHint'
                                    )}
                                    onClick={() =>
                                        actions.scaleUnits.mutate({
                                            direction: 'debuff',
                                        })
                                    }
                                />
                            </PanelSection>
                        )}
                    </div>

                    <PanelSection title={t('panel.plan')}>
                        <QuickAction
                            icon={ClipboardList}
                            label={t('panel.plan')}
                            badge={planPending.length}
                            onClick={() => setPlanOpen(true)}
                        />
                        {planPending.length > 0 && (
                            <QuickAction
                                icon={ClipboardList}
                                label={t('panel.planPending')}
                                badge={planPending.length}
                                onClick={() => reopenPlanItems(battle.id)}
                                closeAfter={closePanel}
                            />
                        )}
                    </PanelSection>

                    <PanelSection title={t('panel.participants')}>
                        {participants.length === 0 ? (
                            <p className="py-2 text-sm text-[var(--hud-muted)] italic">
                                {t('panel.nobody')}
                            </p>
                        ) : (
                            participants.map((p, index) => (
                                <div
                                    key={p.basicInfo.id}
                                    data-tour={
                                        index === 0
                                            ? 'battle.dm-participants'
                                            : undefined
                                    }
                                >
                                    <DmParticipantRow
                                        participant={p}
                                        controlled={
                                            dmControl.id === p.basicInfo.id
                                        }
                                        actions={row}
                                    />
                                </div>
                            ))
                        )}
                    </PanelSection>

                    {isActive && (
                        <HudButton
                            type="button"
                            className="metal-gold metal-fill hud-sc flex h-10 w-full items-center justify-center gap-2 text-base font-bold tracking-[.08em]"
                            onClick={() => {
                                actions.complete.mutate({});
                                closePanel();
                            }}
                        >
                            <Trophy className="size-4" />
                            {t('completeBattle')}
                        </HudButton>
                    )}
                </div>
            </div>

            {SystemDialog ? (
                <SystemDialog
                    participant={conditions.target}
                    onClose={conditions.close}
                    onSubmit={systemConditions.submit}
                    isPending={systemConditions.isPending}
                />
            ) : (
                <ConditionsDialog
                    participant={conditions.target}
                    standard={conditions.standard}
                    custom={conditions.custom}
                    sources={conditionSources}
                    onClose={conditions.close}
                    onSubmit={conditions.submit}
                    isPending={conditions.isPending}
                />
            )}
            <ResponsiveDialog
                open={planOpen}
                onOpenChange={setPlanOpen}
                hud
                size="lg"
                title={t('panel.plan')}
            >
                <BattlePlanEditor
                    campaignId={battle.campaignId}
                    battleId={battle.id}
                    addToReserve={() => {
                        setPlanOpen(false);
                        dialogs.addParticipant.showReserved();
                        closePanel();
                    }}
                />
            </ResponsiveDialog>
            <InitiativeOrderDialog
                participants={initiative.orderTarget}
                onClose={initiative.closeOrder}
                onSubmit={initiative.submitOrder}
                isPending={initiative.isReordering}
            />
            <LegendaryActionDialog
                participant={legendary.target}
                onClose={legendary.close}
            />

            {open && (
                <HudButton
                    type="button"
                    className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px]"
                    aria-label={t('panel.close')}
                    onClick={closePanel}
                />
            )}
        </>
    );
}

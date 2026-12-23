'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    Crown,
    EyeOff,
    Heart,
    LogIn,
    type LucideIcon,
    ShieldAlert,
    Skull,
    Trash2,
} from 'lucide-react';

import { HpInline } from './HpInline';
import { ToolTile } from './ToolTile';

import { HealthBar, Portrait } from '@/components/battle/hud';
import { ParticipantModeMark } from '@/components/battle/modes';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    BattleStatus,
    CombatStatus,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import {
    type DmParticipantActions,
    useBattleRules,
    useBattleSceneData,
    useBattleSceneStatus,
    useModeMarked,
} from '@/lib/hooks/battle';
import { useConfirm } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/use-text';
import { cn } from '@/lib/utils';
import {
    hasLegendaryActions,
    legendaryBadge,
} from '@/lib/utils/battle/actions/legendary-options';
import {
    type DmToolId,
    type DmToolsMode,
    visibleTools,
} from '@/lib/utils/battle/dm-tools';
import { mult } from '@/lib/utils/common/format';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine, TextRef } from '@/types/text';

function scaleLabel(
    { battleData }: BattleParticipant,
    text: (line: LogLine) => string,
    t: ReturnType<typeof useTranslations<'battleDm.row'>>,
    hpScale: TextRef
): string | null {
    const parts = [battleData.hpMultiplier, battleData.damageMultiplier].map(
        (m) => (m !== undefined && m !== 1 ? m : null)
    );

    if (parts[0] === null && parts[1] === null) return null;

    return [
        parts[0] !== null &&
            text({ ...hpScale, params: { value: mult(parts[0]) } }),
        parts[1] !== null && t('scaleDamage', { value: mult(parts[1]) }),
    ]
        .filter(Boolean)
        .join(' · ');
}

export type DmParticipantRowHandlers = DmParticipantActions;

interface ParticipantActionsProps {
    participant: BattleParticipant;
    handlers: DmParticipantRowHandlers;
    mode: DmToolsMode;
    inUse: ReadonlySet<DmToolId>;
    layout: 'row' | 'popover';
}

export function ParticipantActions({
    participant,
    handlers,
    mode,
    inUse,
    layout,
}: ParticipantActionsProps) {
    const {
        onChangeHp,
        onSetHp,
        onTakeControl,
        onRemove,
        onToReserve,
        onKill,
        onConditions,
        onLegendary,
        conditionsEnabled,
        unitControl,
    } = handlers;

    const t = useTranslations('battleDm.row');

    const tCommon = useTranslations('common.actions');

    const confirm = useConfirm();

    const { battle, dmControl } = useBattleSceneData();

    const { pending } = useBattleSceneStatus();

    const { hpLabel } = useBattleRules();

    const { participantTools } = useSystemBattleUi();

    const text = useText();

    const marked = useModeMarked()(participant.basicInfo.id);

    const scale = scaleLabel(participant, text, t, hpLabel.scale);

    const badge = legendaryBadge(participant);

    const [hpOpen, setHpOpen] = useState(false);

    const shown = new Set(
        visibleTools('party', mode, inUse).map((tool) => tool.id)
    );

    const controlled = dmControl.id === participant.basicInfo.id;

    const name = participant.basicInfo.name;

    const { currentHp, maxHp } = participant.combatStats;

    const moduleTools =
        battle.status === BattleStatus.ACTIVE
            ? (participantTools ?? []).filter((tool) =>
                  tool.visible(participant)
              )
            : [];

    const canLegendary =
        !!onLegendary &&
        (hasLegendaryActions(participant) ||
            moduleTools.some((tool) => tool.needs === 'pLegendary'));

    const canKill =
        !!onKill &&
        participant.basicInfo.sourceType === ParticipantSourceType.UNIT &&
        participant.combatStats.status !== CombatStatus.DEAD;

    const ask = async (
        title: string,
        confirmLabel: string,
        destructive: boolean,
        run: () => void
    ) => {
        if (await confirm({ title, confirmLabel, destructive })) run();
    };

    const hpInline = layout === 'popover' || hpOpen;

    const tile = (
        id: DmToolId,
        icon: LucideIcon,
        onClick: () => void,
        extra: { active?: boolean; danger?: boolean } = {}
    ): ReactNode =>
        shown.has(id) && (
            <ToolTile
                key={id}
                tool={id}
                icon={icon}
                compact
                onClick={onClick}
                {...extra}
            />
        );

    const icons = (
        <div
            className={cn(
                'flex flex-wrap items-center gap-0.5',
                layout === 'row' && 'pl-[3.25rem] [--hud-cell:36px]'
            )}
        >
            {layout === 'row' &&
                tile(
                    'pHp',
                    Heart,
                    () =>
                        onSetHp ? setHpOpen(!hpOpen) : onChangeHp(participant),
                    { active: hpOpen }
                )}
            {tile(
                'pControl',
                LogIn,
                () => onTakeControl(controlled ? null : participant),
                { active: controlled }
            )}
            {moduleTools.map((tool) => (
                <ToolTile
                    key={tool.id}
                    tool={tool.id}
                    icon={tool.icon}
                    compact
                    active={tool.active?.(participant)}
                    onClick={() => tool.onClick(participant, handlers)}
                />
            ))}
            {canLegendary &&
                tile('pLegendary', Crown, () => onLegendary(participant))}
            {!!onConditions &&
                conditionsEnabled &&
                tile('pConditions', ShieldAlert, () =>
                    onConditions(participant)
                )}
            {canKill &&
                tile(
                    'pKill',
                    Skull,
                    () =>
                        void ask(
                            t('killConfirm', { name }),
                            t('kill'),
                            true,
                            () => onKill(participant)
                        ),
                    { danger: true }
                )}
            {!!onToReserve &&
                tile(
                    'pToReserve',
                    EyeOff,
                    () =>
                        void ask(
                            t('toReserveConfirm', { name }),
                            t('toReserve'),
                            false,
                            () => onToReserve(participant)
                        )
                )}
            {tile(
                'pRemove',
                Trash2,
                () =>
                    void ask(
                        t('removeConfirm', { name }),
                        tCommon('delete'),
                        true,
                        () => onRemove(participant)
                    ),
                { danger: true }
            )}
        </div>
    );

    const hp = hpInline && onSetHp && (
        <HpInline
            participant={participant}
            pending={pending.has('updateParticipant')}
            onApply={(value) => onSetHp(participant, value)}
        />
    );

    if (layout === 'popover')
        return (
            <div className="flex flex-col gap-1.5">
                {hp}
                {icons}
            </div>
        );

    return (
        <div
            className={cn(
                'flex flex-col gap-1 py-2 not-first:border-t not-first:border-hud-rule',
                controlled && 'bg-hud-panel-2'
            )}
        >
            <div className="flex items-center gap-3">
                <Portrait participant={participant} size={44} />
                <div className="min-w-0 flex-1">
                    <div className="text-base leading-tight font-medium break-words text-hud-ink">
                        {name}
                        {marked && (
                            <ParticipantModeMark className="ml-1 inline size-4 text-[var(--hud-muted)]" />
                        )}
                    </div>
                    <div className="hud-num text-sm font-bold text-hud-soft">
                        {currentHp}/{maxHp}
                    </div>
                    <HealthBar
                        exact
                        participant={participant}
                        className="mt-1"
                    />
                    {scale && (
                        <div
                            className="text-xs break-words text-[var(--hud-muted)]"
                            data-testid="balance-scale"
                        >
                            {scale}
                        </div>
                    )}
                    {badge && (
                        <div
                            className="text-xs break-words text-[var(--hud-muted)]"
                            data-testid="legendary-badge"
                        >
                            {text(badge)}
                        </div>
                    )}
                </div>
            </div>
            {icons}
            {hp}
            {unitControl?.isAssignable(participant) &&
                shown.has('pControl') && (
                    <Label
                        variant="plain"
                        className="flex items-center gap-1.5 pl-[3.25rem] text-xs text-[var(--hud-muted)]"
                    >
                        {t('controls')}
                        <SelectField
                            value={unitControl.valueOf(participant)}
                            options={unitControl.options}
                            onValueChange={(v) =>
                                unitControl.assign(participant, v)
                            }
                            triggerClassName="h-7 w-28 text-xs"
                        />
                    </Label>
                )}
        </div>
    );
}

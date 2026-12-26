'use client';

import { memo, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { HpInline } from './HpInline';
import { useModuleTools } from './ModuleTools';
import { ParticipantToolbar } from './ParticipantToolbar';
import { ScaleInline } from './ScaleInline';

import { HealthBar, Portrait } from '@/components/battle/hud';
import { ParticipantModeMark } from '@/components/battle/modes';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    type DmParticipantActions,
    useBattleRules,
    useBattleSceneData,
    useBattleSceneStatus,
    useModeMarked,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { offTurnActionsOf } from '@/lib/utils/battle/actions/access';
import {
    type DmToolId,
    type DmToolsMode,
    visibleTools,
} from '@/lib/utils/battle/dm-tools';
import { mult } from '@/lib/utils/common/format/format';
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

interface ParticipantSummaryProps {
    participant: BattleParticipant;
    marked: boolean;
    scale: string | null;
    badge: string | null;
}

const ParticipantSummary = memo(function ParticipantSummary({
    participant,
    marked,
    scale,
    badge,
}: ParticipantSummaryProps) {
    const { currentHp, maxHp } = participant.combatStats;

    return (
        <div className="flex items-center gap-3">
            <Portrait participant={participant} size={44} />
            <div className="min-w-0 flex-1">
                <div className="text-base leading-tight font-medium break-words text-hud-ink">
                    {participant.basicInfo.name}
                    {marked && (
                        <ParticipantModeMark className="ml-1 inline size-4 text-[var(--hud-muted)]" />
                    )}
                </div>
                <div className="hud-num text-sm font-bold text-hud-soft">
                    {currentHp}/{maxHp}
                </div>
                <HealthBar exact participant={participant} className="mt-1" />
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
                        {badge}
                    </div>
                )}
            </div>
        </div>
    );
});

interface ParticipantActionsProps {
    participant: BattleParticipant;
    handlers: DmParticipantActions;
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
    const { onSetHp, onSetScale, unitControl } = handlers;

    const t = useTranslations('battleDm.row');

    const { battle, dmControl, viewer } = useBattleSceneData();

    const { pending } = useBattleSceneStatus();

    const { hpLabel } = useBattleRules();

    const text = useText();

    const marked = useModeMarked()(participant.basicInfo.id);

    const badge = offTurnActionsOf(battle.rules).badge(participant);

    const [hpOpen, setHpOpen] = useState(false);

    const shown = useMemo(
        () => new Set(visibleTools('party', mode, inUse).map((t) => t.id)),
        [mode, inUse]
    );

    const moduleTools = useModuleTools(participant);

    const controlled = dmControl.id === participant.basicInfo.id;

    const openInRow = layout === 'row' ? hpOpen : undefined;

    const hpTool = useMemo(
        () => ({ label: hpLabel, open: openInRow, setOpen: setHpOpen }),
        [hpLabel, openInRow]
    );

    const toolbar = (
        <ParticipantToolbar
            participant={participant}
            handlers={handlers}
            shown={shown}
            controlled={controlled}
            moduleTools={moduleTools}
            hp={hpTool}
        />
    );

    const saving = pending.has('updateParticipant');

    const hp = (layout === 'popover' || hpOpen) && (
        <>
            <HpInline
                hpLabel={hpLabel}
                participant={participant}
                pending={saving}
                onApply={(value) => onSetHp(participant, value)}
            />
            {viewer.isDM && (
                <ScaleInline
                    participant={participant}
                    scales={battle.rules.scales?.list ?? []}
                    pending={saving}
                    onApply={(id, value) =>
                        onSetScale(participant, id, value)
                    }
                />
            )}
        </>
    );

    if (layout === 'popover')
        return (
            <div className="flex flex-col gap-1.5">
                {hp}
                {toolbar}
            </div>
        );

    return (
        <div
            className={cn(
                'flex flex-col gap-1 py-2 not-first:border-t not-first:border-hud-rule',
                controlled && 'bg-hud-panel-2'
            )}
        >
            <ParticipantSummary
                participant={participant}
                marked={marked}
                scale={scaleLabel(participant, text, t, hpLabel.scale)}
                badge={badge && text(badge)}
            />
            {toolbar}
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

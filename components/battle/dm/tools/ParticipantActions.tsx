'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { HpInline } from './HpInline';
import { ParticipantSummary } from './ParticipantSummary';
import { ParticipantToolbar } from './ParticipantToolbar';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    type DmParticipantActions,
    useBattleRules,
    useBattleSceneData,
    useBattleSceneStatus,
    useModeMarked,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/use-text';
import { cn } from '@/lib/utils';
import { offTurnActionsOf } from '@/lib/utils/battle/actions/access';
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
    const { onSetHp, unitControl } = handlers;

    const t = useTranslations('battleDm.row');

    const { battle, dmControl } = useBattleSceneData();

    const { pending } = useBattleSceneStatus();

    const { hpLabel } = useBattleRules();

    const text = useText();

    const marked = useModeMarked()(participant.basicInfo.id);

    const badge = offTurnActionsOf(battle.rules).badge(participant);

    const [hpOpen, setHpOpen] = useState(false);

    const shown = new Set(
        visibleTools('party', mode, inUse).map((tool) => tool.id)
    );

    const controlled = dmControl.id === participant.basicInfo.id;

    const toolbar = (
        <ParticipantToolbar
            participant={participant}
            handlers={handlers}
            shown={shown}
            controlled={controlled}
            hpToggle={
                layout === 'row' ? { open: hpOpen, set: setHpOpen } : undefined
            }
        />
    );

    const hp = (layout === 'popover' || hpOpen) && onSetHp && (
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

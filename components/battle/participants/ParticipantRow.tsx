'use client';

import { memo } from 'react';
import { Shield } from 'lucide-react';

import {
    EffectLine,
    HealthBar,
    HealthLabel,
    hitFlashClass,
    HitFloat,
    HpFigure,
    OffMapBadge,
    Portrait,
} from '@/components/battle/hud';
import { ParticipantModeMark } from '@/components/battle/modes';
import { ScaleBadges } from '@/components/battle/scales/ScaleBadges';
import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HitFrame, PortraitFx } from '@/components/fx/PortraitFx';
import { HudButton } from '@/components/hud';
import type { SystemBattleUi } from '@/components/systems/types';
import { useHitFx } from '@/lib/hooks/battle';
import { useCreatureTypeLabel } from '@/lib/i18n/react/use-creature-type';
import { cn } from '@/lib/utils';
import type { FxImpact } from '@/lib/utils/battle/fx';
import { isDown } from '@/lib/utils/battle/participant/state';
import { type DisplayEffect, hpRatio } from '@/lib/utils/battle/view';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { HpLabel } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

export interface ParticipantRowView {
    exact: boolean;
    acText: string | null;
    /** Off-turn actions left */
    poolText: string | null;
    hpLabel: HpLabel;
    current: boolean;
    marked: boolean;
}

interface ParticipantRowProps {
    participant: BattleParticipant;
    effects: readonly DisplayEffect[];
    view: ParticipantRowView;
    impact: FxImpact | null;
    onSelect: (id: string) => void;
    /** From the parent, not the scene context, to keep the row's memo */
    badges?: SystemBattleUi['badges'];
    scales?: RowScales;
}

export interface RowScales {
    list: readonly Scale[];
    states?: BattleParticipant['battleData']['scales'];
}

const sameView = (a: ParticipantRowView, b: ParticipantRowView) =>
    a.exact === b.exact &&
    a.acText === b.acText &&
    a.poolText === b.poolText &&
    a.hpLabel === b.hpLabel &&
    a.current === b.current &&
    a.marked === b.marked;

// a new object on every change of the battle, so it is compared by numbers
const sameNumbers = (a: RowScales['states'], b: RowScales['states']) =>
    a === b ||
    Object.keys({ ...a, ...b }).every((k) => a?.[k]?.value === b?.[k]?.value);

const sameProps = (a: ParticipantRowProps, b: ParticipantRowProps) =>
    a.participant === b.participant &&
    a.effects === b.effects &&
    a.impact === b.impact &&
    a.onSelect === b.onSelect &&
    a.badges === b.badges &&
    a.scales?.list === b.scales?.list &&
    sameNumbers(a.scales?.states, b.scales?.states) &&
    sameView(a.view, b.view);

function RowTitle({
    participant,
    view: { exact, hpLabel, marked },
    down,
}: {
    participant: BattleParticipant;
    view: Pick<ParticipantRowView, 'exact' | 'hpLabel' | 'marked'>;
    down: boolean;
}) {
    // a narrow block wraps the hit points under the name instead of squeezing it out
    const inSlot = !!useHudSlot();

    return (
        <div
            data-row-title={inSlot || undefined}
            className={cn(
                'hud-sc flex h-5 items-center text-base font-bold whitespace-nowrap text-[var(--ink)]',
                down && 'line-through'
            )}
        >
            <span className="truncate">{participant.basicInfo.name}</span>
            {marked && (
                <ParticipantModeMark className="ml-1 size-4 shrink-0 text-[var(--hud-muted)]" />
            )}
            {exact ? (
                <span
                    className={cn(
                        'ml-auto pl-2 font-sans text-sm font-medium tracking-normal',
                        hpRatio(participant) <= 0.25
                            ? 'text-[#e04a35]'
                            : 'text-hud-text'
                    )}
                >
                    <HpFigure
                        participant={participant}
                        prefix={hpLabel.prefix}
                    />
                </span>
            ) : (
                <HealthLabel participant={participant} />
            )}
        </div>
    );
}

export const ParticipantRow = memo(function ParticipantRow({
    participant: live,
    effects,
    view: { exact, acText, poolText, hpLabel, current, marked },
    impact,
    onSelect,
    badges,
    scales,
}: ParticipantRowProps) {
    const creatureTypeLabel = useCreatureTypeLabel();

    const {
        change,
        shown: participant,
        shakeRef,
    } = useHitFx<HTMLDivElement>(live, impact);

    const down = isDown(participant);

    // a narrow block wraps the hit points under the name instead of squeezing it out
    const inSlot = !!useHudSlot();

    return (
        <div
            ref={shakeRef}
            className={cn(
                'relative flex min-h-[76px] w-full items-center gap-3 border-b border-white/[.08] py-2',
                down && 'opacity-40'
            )}
        >
            <HudButton
                type="button"
                data-ux-tile
                aria-label={participant.basicInfo.name}
                onClick={() => onSelect(participant.basicInfo.id)}
                className="absolute inset-0 pointer-coarse:min-h-0"
            />
            <HitFrame change={change} />
            <HitFloat change={change} className="top-2 left-6 text-2xl" />
            <PortraitFx effects={effects} size={48}>
                <Portrait
                    key={`portrait:${change?.id ?? ''}`}
                    participant={participant}
                    fx="main"
                    size={48}
                    current={current}
                    className={cn(
                        'pointer-events-none',
                        !change?.impact && hitFlashClass(change)
                    )}
                />
            </PortraitFx>
            <div className="min-w-0 flex-1">
                {exact && participant.abilities.creatureType && (
                    <div className="text-xs text-[var(--hud-muted)]">
                        {creatureTypeLabel(participant.abilities.creatureType)}
                    </div>
                )}
                <RowTitle
                    participant={participant}
                    view={{ exact, hpLabel, marked }}
                    down={down}
                />
                <HealthBar participant={participant} exact={exact} />
                <OffMapBadge participant={participant} className="mt-1" />
                <EffectLine
                    effects={effects}
                    hideLevels={!exact}
                    scales={scales?.list}
                />
                {badges?.map((Badge, i) => (
                    <Badge key={i} participant={participant} place="row" />
                ))}
                {scales && (
                    <ScaleBadges
                        participant={participant}
                        scales={scales.list}
                        states={scales.states}
                        className="mt-1"
                    />
                )}
                {poolText && (
                    <div className="mt-1 text-xs text-[var(--hud-muted)]">
                        {poolText}
                    </div>
                )}
            </div>
            {acText !== null && (
                <span
                    data-row-secondary={inSlot || undefined}
                    className="mt-3.5 flex w-16 shrink-0 items-center justify-end gap-1.5 self-start text-sm text-hud-soft"
                >
                    {acText}
                    <Shield className="size-4 text-[var(--hud-muted)]" />
                </span>
            )}
        </div>
    );
}, sameProps);

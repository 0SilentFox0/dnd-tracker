'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { useConfirm } from '@/lib/hooks/common';
import { useCampaignRules, useFeats } from '@/lib/hooks/systems-kit';
import {
    type Characteristics,
    editionOf,
    parseSkillAdvanceKey,
} from '@/systems/wfrp/rules/public';
import { skillLabel } from '@/systems/wfrp/ui/public';
import { useCareerOps, useCareers } from '@/systems/wfrpcareers/hooks';
import {
    CAREER_ADVANCE_XP,
    careerChangeCost,
    trappingTickKey,
} from '@/systems/wfrpcareers/rules/advancement';
import type { CareerData } from '@/systems/wfrpcareers/rules/types';

interface Props {
    campaignId: string;
    characterId: string;
    state: Characteristics['career'];
    canRevert: boolean;
    isDM: boolean;
}

interface PickerProps {
    careers: CareerData[];
    state: Characteristics['career'];
    pending: boolean;
    canon: boolean;
    onAssign: (careerId: string) => Promise<unknown>;
}

// DM-only: wfrpCareers messages are loaded for the DM scope only
function CareerPicker({
    careers,
    state,
    pending,
    canon,
    onAssign,
}: PickerProps) {
    const t = useTranslations('wfrpAdvancement.career');

    const td = useTranslations('wfrpCareers.panel');

    const confirm = useConfirm();

    const [pick, setPick] = useState('');

    const assign = async () => {
        const cost = canon
            ? careerChangeCost(
                  careers.find((c) => c.id === state?.careerId)?.class,
                  careers.find((c) => c.id === pick)?.class
              )
            : undefined;

        if (
            state &&
            !(await confirm({
                title: td('replaceTitle'),
                description: [
                    td('replaceBody', {
                        tier: state.tier,
                        have: state.ticks.length,
                    }),
                    cost !== undefined && t('changeCost', { cost }),
                ]
                    .filter(Boolean)
                    .join(' '),
                confirmLabel: t('assign'),
                destructive: true,
            }))
        )
            return;

        await onAssign(pick);
    };

    return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
            <SelectField
                aria-label={t('pick')}
                value={pick}
                onValueChange={setPick}
                options={careers.map((c) => ({ value: c.id, label: c.name }))}
                placeholder={t('pick')}
                triggerClassName="min-h-11 w-full"
            />
            <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!pick || pending}
                onClick={() => void assign()}
            >
                {t('assign')}
            </Button>
        </div>
    );
}

function useTickLabel(campaignId: string, career: CareerData | undefined) {
    const tu = useTranslations('wfrpAdvancement.ui');

    const tc = useTranslations('gameTerms.characteristics');

    const tg = useTranslations('gameTerms');

    const feats = useFeats(campaignId);

    return (tick: string) => {
        const [kind, ...rest] = tick.split(':');

        const key = rest.join(':');

        if (kind === 'characteristic') return tc(`${key as 'ws'}.label`);

        if (kind === 'talent')
            return (
                feats.data?.find((f) => f.id === key)?.name ??
                tu('unknownTalent')
            );

        if (kind === 'trapping')
            return (
                career?.tiers
                    .flatMap((tier) => tier.trappings)
                    .find((name) => trappingTickKey(name) === tick) ?? key
            );

        const { key: skill, spec } = parseSkillAdvanceKey(key);

        return skillLabel(tg, skill, spec);
    };
}

function CareerSummary({
    state,
    career,
    required,
    canon,
    tickLabel,
}: {
    state: NonNullable<Props['state']>;
    career?: { name: string; tiers: { name: string }[] };
    required?: number;
    canon: boolean;
    tickLabel(tick: string): string;
}) {
    const t = useTranslations('wfrpAdvancement.career');

    return (
        <>
            <div className="flex items-baseline justify-between gap-2 text-sm">
                <b className="min-w-0 truncate text-hud-ink">
                    {career?.name ?? '—'}
                </b>
                <span className="shrink-0 text-hud-muted tabular-nums">
                    {t('tier', { tier: state.tier })}
                </span>
            </div>
            {career?.tiers[state.tier - 1]?.name && (
                <p className="text-xs text-hud-muted">
                    {career.tiers[state.tier - 1].name}
                </p>
            )}
            {required !== undefined && (
                <p className="text-sm tabular-nums">
                    {t('ticks', {
                        have: state.ticks.length,
                        need: required,
                    })}
                </p>
            )}
            {required !== undefined && canon && (
                <p className="text-xs text-hud-muted">
                    {t('advanceCost', { cost: CAREER_ADVANCE_XP })}
                </p>
            )}
            {state.ticks.length > 0 && (
                <ul className="flex flex-wrap gap-1 text-xs">
                    {state.ticks.map((tick) => (
                        <li
                            key={tick}
                            className="rounded-sm border border-hud-line px-1.5 py-0.5"
                        >
                            {tickLabel(tick)}
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

// DM-only, like CareerPicker
function DmCareerActions({
    state,
    career,
    canRevert,
    ops,
}: {
    state: NonNullable<Props['state']>;
    career: CareerData | undefined;
    canRevert: boolean;
    ops: ReturnType<typeof useCareerOps>;
}) {
    const td = useTranslations('wfrpCareers.panel');

    const confirm = useConfirm();

    const trappings = career?.tiers[state.tier]?.trappings ?? [];

    const revert = async () => {
        if (
            await confirm({
                title: td('revertTitle'),
                description: td('revertBody'),
                confirmLabel: td('revert'),
                destructive: true,
            })
        )
            await ops.revertCareer();
    };

    return (
        <>
            {trappings.length > 0 && (
                <div
                    role="group"
                    aria-label={td('trappings')}
                    className="space-y-1"
                >
                    <p className="text-sm">{td('trappings')}</p>
                    <div className="flex flex-wrap gap-1">
                        {trappings.map((name) => {
                            const ticked = state.ticks.includes(
                                trappingTickKey(name)
                            );

                            return (
                                <Button
                                    key={name}
                                    type="button"
                                    size="sm"
                                    variant={ticked ? 'default' : 'outline'}
                                    aria-pressed={ticked}
                                    disabled={ops.isPending}
                                    onClick={() =>
                                        void ops.tickTrapping(name, !ticked)
                                    }
                                >
                                    {name}
                                </Button>
                            );
                        })}
                    </div>
                </div>
            )}
            {canRevert && (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={ops.isPending}
                    onClick={() => void revert()}
                >
                    {td('revert')}
                </Button>
            )}
        </>
    );
}

export function CareerPanel({
    campaignId,
    characterId,
    state,
    canRevert,
    isDM,
}: Props) {
    const t = useTranslations('wfrpAdvancement.career');

    const careers = useCareers(campaignId);

    const rules = useCampaignRules(campaignId);

    const ops = useCareerOps(campaignId, characterId);

    const confirm = useConfirm();

    const career = state
        ? careers.data?.find((c) => c.id === state.careerId)
        : undefined;

    const tickLabel = useTickLabel(campaignId, career);

    const canon = editionOf(rules.data).xpTables === 'canon5e';

    const required =
        state && state.tier < 4
            ? rules.data?.advancement.career.ticksRequired[state.tier - 1]
            : undefined;

    const advance = async () => {
        if (!state) return;

        const short = required !== undefined && state.ticks.length < required;

        if (
            short &&
            !(await confirm({
                title: t('advance'),
                description: t('forceBody', {
                    have: state.ticks.length,
                    need: required,
                }),
                confirmLabel: t('advance'),
            }))
        )
            return;

        await ops.advanceCareer(short);
    };

    const picker = isDM && (
        <CareerPicker
            careers={careers.data ?? []}
            state={state}
            pending={ops.isPending}
            canon={canon}
            onAssign={ops.setCareer}
        />
    );

    if (!state) {
        return (
            <HudSection title={t('title')}>
                {isDM ? (
                    picker
                ) : (
                    <p className="text-sm text-hud-muted">{t('none')}</p>
                )}
            </HudSection>
        );
    }

    return (
        <HudSection title={t('title')}>
            <div className="space-y-2">
                <CareerSummary
                    state={state}
                    career={career}
                    required={required}
                    canon={canon}
                    tickLabel={tickLabel}
                />
                {isDM && state.tier < 4 && (
                    <Button
                        type="button"
                        size="sm"
                        disabled={ops.isPending}
                        onClick={() => void advance()}
                    >
                        {t('advance')}
                    </Button>
                )}
                {isDM && (
                    <DmCareerActions
                        state={state}
                        career={career}
                        canRevert={canRevert}
                        ops={ops}
                    />
                )}
                {picker}
            </div>
        </HudSection>
    );
}

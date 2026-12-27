'use client';

import { useTranslations } from 'next-intl';

import { Section } from './Section';

import {
    EffectIcon,
    HealthBar,
    HealthLabel,
    hitFlashClass,
    HitFloat,
    HpFigure,
    ZoomablePortrait,
} from '@/components/battle/hud';
import { CasterMagicPool } from '@/components/battle/magic/CasterMagicPool';
import { ScaleDetails } from '@/components/battle/scales/ScaleDetails';
import {
    useSystemBattleUi,
    useSystemFx,
} from '@/components/battle/use-system-battle-ui';
import { HitFrame } from '@/components/fx/PortraitFx';
import { MonsterStatblock } from '@/components/units/MonsterStatblock';
import {
    useBattleRules,
    useBattleSceneData,
    useFxImpacts,
    useHitFx,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { lineKey } from '@/lib/i18n/translate/text-ref';
import { cn } from '@/lib/utils';
import { effectName } from '@/lib/utils/battle/common/terms';
import {
    canSeeExactStats,
    effectLines,
    resolveObservedTraits,
    statblockOf,
} from '@/lib/utils/battle/view';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

interface ParticipantDetailsProps {
    participant: BattleParticipant;
}

/** Keyed by id so FX state doesn't carry over to another participant and an HP change doesn't float someone else's number. */
export function ParticipantDetails({ participant }: ParticipantDetailsProps) {
    return (
        <ParticipantDetailsBody
            key={participant.basicInfo.id}
            participant={participant}
        />
    );
}

function EffectRow({
    effect: e,
    owner,
    scales,
}: {
    effect: ActiveEffect;
    owner: BattleParticipant;
    scales?: readonly Scale[];
}) {
    const t = useTranslations('battle.details');

    const text = useText();

    const abilityT = useTranslator('abilityRegistry');

    return (
        <div className="flex gap-3 border-b border-white/[.08] py-2.5">
            <span
                className={
                    e.type === 'buff' ? 'text-hud-ink' : 'text-hud-danger'
                }
            >
                <EffectIcon effect={e} size={36} />
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex justify-between text-base font-medium text-[var(--ink)]">
                    <span>{text(effectName(e))}</span>
                    <span className="text-sm font-normal text-[var(--hud-muted)]">
                        {e.zone
                            ? t('zone')
                            : e.permanent
                              ? t('permanent')
                              : t('rounds', { count: e.duration })}
                    </span>
                </div>
                {effectLines(e, abilityT, owner, scales)
                    .map(text)
                    .map((line) => (
                        <p
                            key={line}
                            className="mt-0.5 text-sm leading-[18px] text-hud-soft"
                        >
                            {line}
                        </p>
                    ))}
                {e.source && (
                    <p className="text-sm leading-[18px] text-hud-soft">
                        {t('from', {
                            source: e.source.abilityName
                                ? `${e.source.abilityName} (${e.source.name})`
                                : e.source.name,
                        })}
                    </p>
                )}
            </div>
        </div>
    );
}

function ObservedTraits({
    traits,
}: {
    traits: ReturnType<typeof resolveObservedTraits>;
}) {
    const t = useTranslations('battle.details');

    const text = useText();

    return (
        <Section title={t('observed')}>
            {traits.map((trait) => (
                <div
                    key={lineKey(trait.label)}
                    className="flex min-h-10 items-center justify-between border-b border-white/[.08]"
                >
                    <span>{text(trait.label)}</span>
                    <span className="font-medium text-[var(--ink)]">
                        {trait.kind === 'immunity'
                            ? t('immunity')
                            : `${trait.value}%`}
                    </span>
                </div>
            ))}
        </Section>
    );
}

function ParticipantDetailsBody({
    participant: live,
}: ParticipantDetailsProps) {
    const t = useTranslations('battle.details');

    const { battle, viewer, effects: allEffects } = useBattleSceneData();

    const { hpLabel } = useBattleRules();

    const { ParticipantStats } = useSystemBattleUi();

    const impactFor = useFxImpacts(useSystemFx());

    const {
        change,
        shown: participant,
        shakeRef,
    } = useHitFx<HTMLDivElement>(live, impactFor(live.basicInfo.id));

    const exact = canSeeExactStats(participant, viewer);

    const statblock = exact ? statblockOf(participant) : null;

    const log = battle.battleLog ?? [];

    const effects = allEffects.get(participant.basicInfo.id) ?? [];

    const traits = exact
        ? []
        : resolveObservedTraits(
              log,
              participant.basicInfo.id,
              battle.knowledge
          );

    return (
        <div className="text-[var(--bone)]">
            <div ref={shakeRef} className="relative flex items-center gap-4">
                <HitFrame change={change} />
                <HitFloat change={change} className="top-0 left-4 text-2xl" />
                <ZoomablePortrait
                    flashKey={`portrait:${change?.id ?? ''}`}
                    participant={participant}
                    fx="detail"
                    size={64}
                    className={cn(!change?.impact && hitFlashClass(change))}
                />
                <div>
                    <div className="hud-sc text-xl leading-7 font-bold">
                        {participant.basicInfo.name}
                    </div>
                    {exact ? (
                        <div className="text-sm text-hud-text">
                            <HpFigure
                                participant={participant}
                                prefix={hpLabel.prefix}
                            />
                        </div>
                    ) : (
                        <HealthLabel participant={participant} />
                    )}
                </div>
            </div>
            <HealthBar
                participant={participant}
                exact={exact}
                className="mt-3"
            />
            <CasterMagicPool participant={participant} className="mt-3" />
            {statblock && (
                <Section title={t('statblock')}>
                    <MonsterStatblock block={statblock} />
                </Section>
            )}
            {ParticipantStats && (
                <ParticipantStats participant={participant} exact={exact} />
            )}
            <ScaleDetails
                participant={participant}
                order={battle.initiativeOrder}
                rules={battle.rules}
            />
            <Section title={t('effects')}>
                {effects.length === 0 && (
                    <div className="py-2 text-sm text-[var(--hud-muted)]">
                        {t('none')}
                    </div>
                )}
                {effects.map((e) => (
                    <EffectRow
                        key={e.id}
                        effect={e}
                        scales={battle.rules.scales?.list}
                        owner={
                            battle.initiativeOrder.find(
                                (p) =>
                                    p.basicInfo.id === e.source?.participantId
                            ) ?? participant
                        }
                    />
                ))}
            </Section>
            {traits.length > 0 && <ObservedTraits traits={traits} />}
        </div>
    );
}

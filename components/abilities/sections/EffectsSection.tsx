'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';

import type { AbilitySectionProps } from '../editor/AbilityPanel';
import { useAbilityEditor } from '../editor/editor-context';
import { FieldErrors } from '../editor/FieldErrors';
import { NestedEffectsEditor } from '../editor/NestedEffectsEditor';
import { useScaleDefaults } from '../fields/scale-options';
import { EffectCard } from '../flow/EffectCard';
import { sectionId, SectionShell } from './SectionShell';

import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { newEffect } from '@/lib/utils/abilities/editor';

export function EffectsSection({
    ability,
    path,
    onChange,
    state,
}: AbilitySectionProps) {
    const t = useTranslations('abilities.effects');

    const { campaignId, errorsByPath } = useAbilityEditor();

    const { kinds } = useAbilityComposition(campaignId);

    const withScale = useScaleDefaults();

    const frame = useRef<number>(undefined);

    useEffect(() => () => cancelAnimationFrame(frame.current ?? 0), []);

    const revealLast = () => {
        cancelAnimationFrame(frame.current ?? 0);
        frame.current = requestAnimationFrame(() => {
            const cards = document.querySelectorAll<HTMLElement>(
                `#${CSS.escape(sectionId(path, 'then'))}-body [data-effect-card]`
            );

            cards[cards.length - 1]?.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
            });
        });
    };

    const change = (effects: typeof ability.effects) => {
        onChange({ ...ability, effects });

        if (effects.length > ability.effects.length) {
            if (!state.open) state.onToggle();

            revealLast();
        }
    };

    return (
        <SectionShell path={path} part="then" title={t('title')} state={state}>
            <FieldErrors errors={errorsByPath[`${path}.effects`] ?? []} />
            <NestedEffectsEditor
                effects={ability.effects}
                path={`${path}.effects`}
                className=""
                limits={{ min: 0 }}
                labels={{ add: t('add') }}
                create={() =>
                    withScale(
                        newEffect(kinds(ability.trigger)[0], ability.trigger)
                    )
                }
                onChange={change}
                renderCard={({ effect, path: p, actions }) => (
                    <div data-effect-card className="space-y-1">
                        <FieldErrors errors={errorsByPath[p] ?? []} />
                        <EffectCard
                            effect={effect}
                            trigger={ability.trigger}
                            path={p}
                            actions={actions}
                        />
                    </div>
                )}
            />
        </SectionShell>
    );
}

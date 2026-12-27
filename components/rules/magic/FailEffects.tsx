'use client';

import { useTranslations } from 'next-intl';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { NestedEffectsEditor } from '@/components/abilities/editor/NestedEffectsEditor';
import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { newEffect } from '@/lib/utils/abilities/editor';
import type { Effect, Trigger } from '@/lib/utils/abilities/schema';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';

type Effects = NonNullable<
    MagicLayersRules['roll']
>['onFail']['effects'];

/** The cast the roll belongs to */
const TRIGGER: Trigger = {
    event: 'spellCast',
    phase: 'after',
    role: 'caster',
};

/** As in the branches of a check: nothing nested and no map cell to pick */
const NOT_INSIDE: readonly string[] = ['summon', 'randomOf', 'when', 'check'];

export function FailEffects({
    campaignId,
    effects,
    onChange,
}: {
    campaignId: string;
    effects: Effects;
    onChange: (effects: Effects) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const ta = useTranslations('abilities.effects');

    const kinds = useAbilityComposition(campaignId)
        .kinds(TRIGGER)
        .filter((k) => !NOT_INSIDE.includes(k));

    return (
        <AbilityEditorProvider value={{ campaignId, errorsByPath: {} }}>
            <NestedEffectsEditor
                effects={effects as Effect[]}
                path="onFail"
                className=""
                limits={{ min: 0, max: 4 }}
                labels={{ heading: t('failEffects'), add: ta('add') }}
                create={() => newEffect(kinds[0], TRIGGER)}
                onChange={(next) => onChange(next as Effects)}
                renderCard={({ effect, path, actions }) => (
                    <EffectCard
                        effect={effect}
                        trigger={TRIGGER}
                        path={path}
                        actions={actions}
                        kinds={kinds}
                    />
                )}
            />
        </AbilityEditorProvider>
    );
}

'use client';

import { NestedEffectsEditor } from '@/components/abilities/editor/NestedEffectsEditor';
import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { allowedEffectKinds, newEffect } from '@/lib/utils/abilities/editor';
import type { Effect, NonRandomEffect } from '@/lib/utils/abilities/schema';
import { SPELL_EFFECT_TRIGGER } from '@/lib/utils/spells/editor/spell-only';

export const NESTED_KINDS = allowedEffectKinds(SPELL_EFFECT_TRIGGER).filter(
    (k) =>
        k !== 'randomOf' &&
        k !== 'when' &&
        k !== 'check' &&
        k !== 'extraTurn' &&
        k !== 'strikeBack'
);

const KINDS_WITH_WHEN = [...NESTED_KINDS, 'when' as const];

interface EffectListEditorProps {
    effects: NonRandomEffect[];
    path: string;
    limits: { min: number; max?: number };
    labels: { heading?: string; add: string };
    allowWhen?: boolean;
    onChange: (effects: NonRandomEffect[]) => void;
}

export function EffectListEditor({
    effects,
    path,
    limits,
    labels,
    allowWhen = false,
    onChange,
}: EffectListEditorProps) {
    return (
        <NestedEffectsEditor
            effects={effects}
            path={path}
            limits={limits}
            labels={labels}
            create={() =>
                newEffect('heal', SPELL_EFFECT_TRIGGER) as NonRandomEffect
            }
            onChange={onChange}
            renderCard={({ effect, path: cardPath, actions }) => (
                <EffectCard
                    effect={effect as Effect}
                    trigger={SPELL_EFFECT_TRIGGER}
                    path={cardPath}
                    kinds={allowWhen ? KINDS_WITH_WHEN : NESTED_KINDS}
                    actions={{
                        ...actions,
                        onChange: (next) =>
                            actions.onChange(next as NonRandomEffect),
                    }}
                />
            )}
        />
    );
}

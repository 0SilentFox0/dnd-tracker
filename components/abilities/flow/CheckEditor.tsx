'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { useAbilityEditor } from '../editor/editor-context';
import { NestedEffectsEditor } from '../editor/NestedEffectsEditor';
import { FieldRenderer } from '../fields/FieldRenderer';

import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { newEffect } from '@/lib/utils/abilities/editor';
import { getAtPath, setAtPath } from '@/lib/utils/abilities/editor-paths';
import { EFFECT_REGISTRY } from '@/lib/utils/abilities/registry/effects';
import type {
    CheckEffect,
    Effect,
    EffectKind,
    Trigger,
} from '@/lib/utils/abilities/schema';

type Branch = CheckEffect['success'];

/** `summon` needs a map cell nobody can pick while a check waits; the rest do not nest */
const NOT_INSIDE: readonly string[] = ['summon', 'randomOf', 'when', 'check'];

interface CheckEditorProps {
    effect: CheckEffect;
    trigger: Trigger;
    path: string;
    onChange: (e: Effect) => void;
    renderCard: (args: {
        effect: Effect;
        path: string;
        kinds: EffectKind[];
        actions: { onChange: (e: Effect) => void; onRemove?: () => void };
    }) => ReactNode;
}

export function CheckEditor({
    effect,
    trigger,
    path,
    onChange,
    renderCard,
}: CheckEditorProps) {
    const t = useTranslations('abilities.effect');

    const kinds = useAbilityComposition(useAbilityEditor().campaignId)
        .kinds(trigger)
        .filter((k) => !NOT_INSIDE.includes(k));

    const fields = EFFECT_REGISTRY.check.fields.filter(
        (f) => f.input !== 'effects'
    );

    const branch = (key: 'success' | 'failure') => (
        <NestedEffectsEditor
            effects={(effect[key] ?? []) as Effect[]}
            path={`${path}.${key}`}
            limits={{ min: 0, max: 4 }}
            labels={{
                heading: t(
                    key === 'success' ? 'branchSuccess' : 'branchFailure'
                ),
                add: t(key === 'success' ? 'addSuccess' : 'addFailure'),
            }}
            create={() => newEffect('heal', trigger)}
            onChange={(next) =>
                onChange({
                    ...effect,
                    [key]:
                        next.length || key === 'success'
                            ? (next as Branch)
                            : undefined,
                } as unknown as Effect)
            }
            renderCard={(args) => renderCard({ ...args, kinds })}
        />
    );

    return (
        <>
            {fields.map((f) => (
                <FieldRenderer
                    key={f.name}
                    meta={f}
                    owner="effects.check"
                    path={`${path}.${f.name}`}
                    value={getAtPath(effect, f.name)}
                    onChange={(v) =>
                        onChange(
                            setAtPath(
                                effect as unknown as Effect,
                                f.name,
                                v
                            )
                        )
                    }
                />
            ))}
            {branch('success')}
            {branch('failure')}
        </>
    );
}

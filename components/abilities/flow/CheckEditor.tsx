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
    AnyEffect,
    CheckEffect,
    Effect,
    EffectKind,
    Trigger,
} from '@/lib/utils/abilities/schema';
import {
    type CheckBranch,
    checkBranches,
    hasCriticalBranch,
} from '@/lib/utils/abilities/schema/effects/nested-effects';

type Branch = CheckEffect['success'];

const BRANCH_LABELS = {
    success: ['branchSuccess', 'addSuccess'],
    failure: ['branchFailure', 'addFailure'],
} as const;

const CRITICAL_LABELS = {
    criticalSuccess: ['branchCriticalSuccess', 'addCriticalSuccess'],
    criticalFailure: ['branchCriticalFailure', 'addCriticalFailure'],
} as const;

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

    const tDegrees = useTranslations('abilityEditor.checkDegrees');

    const offer = useAbilityComposition(useAbilityEditor().campaignId);

    const kinds = offer.kinds(trigger).filter((k) => !NOT_INSIDE.includes(k));

    const shown = (key: CheckBranch) =>
        key === 'success' ||
        key === 'failure' ||
        offer.degrees ||
        !!effect[key]?.length;

    const idle = !offer.degrees && hasCriticalBranch([effect]);

    const fields = EFFECT_REGISTRY.check.fields.filter(
        (f) => f.input !== 'effects'
    );

    // the editors are typed by the spell-compatible `Effect`
    const change = (next: AnyEffect) => onChange(next as Effect);

    const labels = (key: CheckBranch) => {
        const [heading, add] =
            key === 'success' || key === 'failure'
                ? BRANCH_LABELS[key].map((k) => t(k))
                : CRITICAL_LABELS[key].map((k) => tDegrees(k));

        return { heading, add };
    };

    const branch = (key: CheckBranch) => (
        <NestedEffectsEditor
            key={key}
            effects={(effect[key] ?? []) as Effect[]}
            path={`${path}.${key}`}
            limits={{ min: 0, max: 4 }}
            labels={labels(key)}
            create={() => newEffect('heal', trigger)}
            onChange={(next) =>
                change({
                    ...effect,
                    [key]:
                        next.length || key === 'success'
                            ? (next as Branch)
                            : undefined,
                })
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
                    onChange={(v) => change(setAtPath(effect, f.name, v))}
                />
            ))}
            {checkBranches(effect)
                .filter(({ key }) => shown(key))
                .map(({ key }) => branch(key))}
            {idle && (
                <p className="col-span-full text-xs text-muted-foreground">
                    {tDegrees('critIdle')}
                </p>
            )}
        </>
    );
}

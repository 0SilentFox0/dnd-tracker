'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { useAbilityEditor, useErrorsUnder } from '../editor/editor-context';
import { FieldErrors } from '../editor/FieldErrors';
import { NestedEffectsEditor } from '../editor/NestedEffectsEditor';
import { FlagEditor } from '../effect-renderers/FlagEditor';
import { ConditionField } from '../fields/ConditionField';
import { FieldRenderer } from '../fields/FieldRenderer';

import { localizeField } from '@/components/abilities/fields/registry-labels';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useAbilityText } from '@/lib/hooks/abilities';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useSpellGroups } from '@/lib/hooks/spells';
import { useTranslator } from '@/lib/i18n/use-translator';
import { changeEffectKind, newEffect } from '@/lib/utils/abilities/editor';
import { getAtPath, setAtPath } from '@/lib/utils/abilities/editor-paths';
import { EFFECT_REGISTRY } from '@/lib/utils/abilities/registry/effects';
import type { Effect, EffectKind, Trigger } from '@/lib/utils/abilities/schema';

interface EffectCardProps {
    effect: Effect;
    trigger: Trigger;
    path: string;
    /** Without onRemove the ✕ is disabled (e.g. the last two randomOf options). */
    actions: {
        onChange: (e: Effect) => void;
        onRemove?: () => void;
        onSwitchKind?: (kind: string) => void;
    };
    kinds?: EffectKind[];
    /** Extra header-select entries (spell-only kinds); picking one calls `actions.onSwitchKind`. */
    extraKinds?: { value: string; label: string }[];
}

export function EffectCard({
    effect,
    trigger,
    path,
    actions,
    kinds,
    extraKinds = [],
}: EffectCardProps) {
    const t = useTranslations('abilities.effect');

    const tr = useTranslator('abilityRegistry');

    const def = EFFECT_REGISTRY[effect.kind as EffectKind];

    const errorsUnder = useErrorsUnder(path);

    const text = useAbilityText();

    const { campaignId, errorsByPath } = useAbilityEditor();

    const kindErrors = errorsByPath[`${path}.kind`] ?? [];

    const pickable = useAbilityComposition(campaignId).kinds(trigger);

    const schoolFlag =
        effect.kind === 'flag' && effect.flag === 'spellTargeting';

    const { data: spellGroups = [] } = useSpellGroups(campaignId, {
        enabled: schoolFlag,
    });

    const effectText =
        schoolFlag && effect.school
            ? text.effect({
                  ...effect,
                  school:
                      spellGroups.find((group) => group.id === effect.school)
                          ?.name ?? effect.school,
              })
            : text.effect(effect);

    if (!def) {
        return (
            <div className="rounded-lg border border-dashed p-2 text-xs">
                <div className="flex items-center justify-between font-medium">
                    {t('unknown')}
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={actions.onRemove}
                        disabled={!actions.onRemove}
                        title={actions.onRemove ? undefined : t('minOptions')}
                        aria-label={t('delete')}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>
                <pre className="overflow-x-auto text-muted-foreground">
                    {JSON.stringify(effect)}
                </pre>
                <FieldErrors
                    errors={errorsUnder}
                    testId={`effect-errors-${path}`}
                />
            </div>
        );
    }

    const shown = kinds ?? pickable;

    const options = [
        ...(shown.includes(effect.kind) ? shown : [effect.kind, ...shown]).map(
            (k) => ({ value: k, label: tr(`effects.${k}.label`) })
        ),
        ...extraKinds,
    ];

    const set = (name: string, v: unknown) =>
        actions.onChange(setAtPath(effect, name, v));

    const body =
        effect.kind === 'flag' ? (
            <FlagEditor
                effect={effect}
                path={path}
                onChange={actions.onChange}
            />
        ) : effect.kind === 'when' ? (
            <WhenEditor
                effect={effect}
                trigger={trigger}
                path={path}
                onChange={actions.onChange}
            />
        ) : effect.kind === 'randomOf' ? (
            <RandomOfEditor
                effect={effect}
                trigger={trigger}
                path={path}
                onChange={actions.onChange}
            />
        ) : (
            def.fields
                .filter(
                    (f) =>
                        !f.visibleWhen ||
                        f.visibleWhen(effect as Record<string, unknown>)
                )
                .map((f) => (
                    <FieldRenderer
                        key={f.name}
                        meta={f}
                        owner={`effects.${effect.kind}`}
                        path={`${path}.${f.name}`}
                        value={getAtPath(effect, f.name)}
                        onChange={(v) => set(f.name, v)}
                    />
                ))
        );

    return (
        <div className="space-y-2 rounded-lg border bg-muted/30 p-2">
            <div className="flex items-start gap-2">
                <div className="flex-1">
                    <SelectField
                        aria-label={t('kind')}
                        value={effect.kind}
                        options={options}
                        onValueChange={(k) =>
                            extraKinds.some((x) => x.value === k)
                                ? actions.onSwitchKind?.(k)
                                : actions.onChange(
                                      changeEffectKind(
                                          effect,
                                          k as EffectKind,
                                          trigger,
                                          t('defaultNote')
                                      )
                                  )
                        }
                    />
                </div>
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={actions.onRemove}
                    disabled={!actions.onRemove}
                    title={actions.onRemove ? undefined : t('minOptions')}
                    aria-label={t('delete')}
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>
            <FieldErrors errors={kindErrors} />
            <div className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0">
                {body}
            </div>
            <p className="text-xs text-primary">
                <span aria-hidden>= </span>
                <span>{effectText}</span>
            </p>
        </div>
    );
}

type RandomOf = Extract<Effect, { kind: 'randomOf' }>;

function RandomOfEditor({
    effect,
    trigger,
    path,
    onChange,
}: {
    effect: RandomOf;
    trigger: Trigger;
    path: string;
    onChange: (e: Effect) => void;
}) {
    const t = useTranslations('abilities.effect');

    const kinds = useAbilityComposition(useAbilityEditor().campaignId)
        .kinds(trigger)
        .filter((k) => k !== 'randomOf' && k !== 'when');

    return (
        <NestedEffectsEditor
            effects={effect.options}
            path={`${path}.options`}
            limits={{ min: 2 }}
            labels={{ heading: t('options'), add: t('addOption') }}
            create={() =>
                newEffect('heal', trigger) as RandomOf['options'][number]
            }
            onChange={(options) => onChange({ ...effect, options })}
            renderCard={({ effect: option, path: optionPath, actions }) => (
                <EffectCard
                    effect={option}
                    trigger={trigger}
                    path={optionPath}
                    kinds={kinds}
                    actions={{
                        ...actions,
                        onChange: (next) =>
                            actions.onChange(
                                next as RandomOf['options'][number]
                            ),
                    }}
                />
            )}
        />
    );
}

type When = Extract<Effect, { kind: 'when' }>;

type WhenBranch = When['then'];

function WhenEditor({
    effect,
    trigger,
    path,
    onChange,
}: {
    effect: When;
    trigger: Trigger;
    path: string;
    onChange: (e: Effect) => void;
}) {
    const t = useTranslations('abilities.effect');

    const kinds = useAbilityComposition(useAbilityEditor().campaignId)
        .kinds(trigger)
        .filter((k) => k !== 'randomOf' && k !== 'when');

    const tr = useTranslator('abilityRegistry');

    const te = useTranslator('abilityEditor');

    const [ifField, , , targetMeta] = EFFECT_REGISTRY.when.fields;

    const ifMeta = localizeField(tr, te, 'effects.when', ifField);

    const ifLabel = ifMeta.label;

    const branch = (key: 'then' | 'else', min: number) => (
        <NestedEffectsEditor
            effects={effect[key] ?? []}
            path={`${path}.${key}`}
            limits={{ min, max: 4 }}
            labels={{
                heading: t(key === 'then' ? 'branchThen' : 'branchElse'),
                add: t(key === 'then' ? 'addThen' : 'addElse'),
            }}
            create={() => newEffect('heal', trigger) as WhenBranch[number]}
            onChange={(next) =>
                onChange({
                    ...effect,
                    [key]: next.length || key === 'then' ? next : undefined,
                })
            }
            renderCard={({ effect: child, path: childPath, actions }) => (
                <EffectCard
                    effect={child}
                    trigger={trigger}
                    path={childPath}
                    kinds={kinds}
                    actions={{
                        ...actions,
                        onChange: (next) =>
                            actions.onChange(next as WhenBranch[number]),
                    }}
                />
            )}
        />
    );

    return (
        <>
            <div className="col-span-6 space-y-1">
                <Label className="text-xs text-muted-foreground">
                    {ifLabel}
                </Label>
                <ConditionField
                    id={`${path}.if`}
                    value={effect.if}
                    meta={ifMeta}
                    onChange={(v) =>
                        onChange({ ...effect, if: v ?? effect.if })
                    }
                />
            </div>
            {branch('then', 1)}
            {branch('else', 0)}
            <FieldRenderer
                meta={targetMeta}
                owner="effects.when"
                path={`${path}.target`}
                value={effect.target}
                onChange={(v) =>
                    onChange({ ...effect, target: v as When['target'] })
                }
            />
        </>
    );
}

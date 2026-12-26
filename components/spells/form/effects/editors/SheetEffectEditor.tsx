'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { NestedEffectsEditor } from '@/components/abilities/editor/NestedEffectsEditor';
import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { newEffect } from '@/lib/utils/abilities/editor';
import type { Effect, Trigger } from '@/lib/utils/abilities/schema';
import type { SheetModifier } from '@/lib/utils/characters/sheet-effects/modifier-schema';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/fields/utility-effects';

const UNITS = ['round', 'minute', 'hour', 'day'] as const;

const amountText = (a: SheetEffectSpellEffect['duration']['amount']) =>
    typeof a === 'number' ? String(a) : a.formula;

const parseAmount = (v: string): SheetEffectSpellEffect['duration']['amount'] =>
    /^\d+$/.test(v.trim()) ? Number(v) : { formula: v };

const PASSIVE: Trigger = { event: 'passive' };

export function SheetEffectEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'sheetEffect'>) {
    const t = useTranslator('editors');

    const modifierKinds = useAbilityComposition(useAbilityEditor().campaignId)
        .kinds(PASSIVE)
        .filter((k) => k !== 'note');

    return (
        <>
            <div className="col-span-3 min-w-0 space-y-1">
                <Label
                    htmlFor={`${path}.duration.amount`}
                    className="text-xs text-muted-foreground"
                >
                    {t('spellEffects.fields.sheetEffect.amount')}
                </Label>
                <Input
                    id={`${path}.duration.amount`}
                    value={amountText(effect.duration.amount)}
                    onChange={(e) =>
                        onChange({
                            ...effect,
                            duration: {
                                ...effect.duration,
                                amount: parseAmount(e.target.value),
                            },
                        })
                    }
                />
            </div>
            <div className="col-span-3 min-w-0 space-y-1">
                <Label
                    htmlFor={`${path}.duration.unit`}
                    className="text-xs text-muted-foreground"
                >
                    {t('spellEffects.fields.sheetEffect.unit')}
                </Label>
                <SelectField
                    id={`${path}.duration.unit`}
                    value={effect.duration.unit}
                    options={UNITS.map((value) => ({
                        value,
                        label: t(`spellEffects.options.unit.${value}`),
                    }))}
                    onValueChange={(unit) =>
                        onChange({
                            ...effect,
                            duration: {
                                ...effect.duration,
                                unit: unit as (typeof UNITS)[number],
                            },
                        })
                    }
                />
            </div>
            <div className="col-span-6 min-w-0 space-y-1">
                <Label
                    htmlFor={`${path}.restBenefit`}
                    className="text-xs text-muted-foreground"
                >
                    {t('spellEffects.fields.sheetEffect.restBenefit')}
                </Label>
                <SelectField
                    id={`${path}.restBenefit`}
                    value={effect.restBenefit ?? 'none'}
                    options={[
                        {
                            value: 'none',
                            label: t(
                                'spellEffects.fields.sheetEffect.restBenefitNone'
                            ),
                        },
                        {
                            value: 'short',
                            label: t(
                                'spellEffects.fields.sheetEffect.restBenefitShort'
                            ),
                        },
                    ]}
                    onValueChange={(v) =>
                        onChange(
                            pruneEmpty({
                                ...effect,
                                restBenefit: v === 'short' ? 'short' : undefined,
                            })
                        )
                    }
                />
            </div>
            {effect.restBenefit && (
                <>
                    {(['heal', 'upcastHeal'] as const).map((field) => (
                        <div key={field} className="col-span-3 min-w-0 space-y-1">
                            <Label
                                htmlFor={`${path}.${field}`}
                                className="text-xs text-muted-foreground"
                            >
                                {t(`spellEffects.fields.sheetEffect.${field}`)}
                            </Label>
                            <Input
                                id={`${path}.${field}`}
                                value={effect[field] ?? ''}
                                onChange={(e) =>
                                    onChange(
                                        pruneEmpty({
                                            ...effect,
                                            [field]: e.target.value.trim() || undefined,
                                        })
                                    )
                                }
                            />
                        </div>
                    ))}
                </>
            )}
            <NestedEffectsEditor<SheetModifier>
                effects={effect.modifiers ?? []}
                path={`${path}.modifiers`}
                limits={{ min: 0, max: 6 }}
                labels={{
                    heading: t('spellEffects.fields.sheetEffect.modifiers'),
                    add: t('spellEffects.fields.sheetEffect.addModifier'),
                }}
                create={() =>
                    newEffect('modifyStat', PASSIVE) as SheetModifier
                }
                onChange={(modifiers) =>
                    onChange(pruneEmpty({ ...effect, modifiers }))
                }
                renderCard={({ effect: mod, path: p, actions }) => (
                    <EffectCard
                        effect={mod as Effect}
                        trigger={PASSIVE}
                        path={p}
                        kinds={modifierKinds}
                        actions={{
                            onChange: (next) =>
                                actions.onChange(next as SheetModifier),
                            onRemove: actions.onRemove,
                        }}
                    />
                )}
            />
        </>
    );
}

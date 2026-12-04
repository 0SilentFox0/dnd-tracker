'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';

import { NestedEffectsEditor } from '@/components/abilities/editor/NestedEffectsEditor';
import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import { newEffect } from '@/lib/utils/abilities/editor';
import type { StaticEffect, Trigger } from '@/lib/utils/abilities/schema';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';

const UNITS = ['minute', 'hour', 'day'] as const;

const MODIFIER_KINDS = ['modifyStat', 'damageBonus', 'flag'] as const;

const PASSIVE: Trigger = { event: 'passive' };

export function SheetEffectEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'sheetEffect'>) {
    const t = useTranslator('editors');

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
                    type="number"
                    min={1}
                    max={99}
                    value={effect.duration.amount}
                    onChange={(e) =>
                        onChange({
                            ...effect,
                            duration: {
                                ...effect.duration,
                                amount: Number(e.target.value),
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
            <NestedEffectsEditor<StaticEffect>
                effects={effect.modifiers ?? []}
                path={`${path}.modifiers`}
                limits={{ min: 0, max: 6 }}
                labels={{
                    heading: t('spellEffects.fields.sheetEffect.modifiers'),
                    add: t('spellEffects.fields.sheetEffect.addModifier'),
                }}
                create={() =>
                    newEffect('modifyStat', PASSIVE) as StaticEffect
                }
                onChange={(modifiers) =>
                    onChange(pruneEmpty({ ...effect, modifiers }))
                }
                renderCard={({ effect: mod, path: p, actions }) => (
                    <EffectCard
                        effect={mod}
                        trigger={PASSIVE}
                        path={p}
                        kinds={[...MODIFIER_KINDS]}
                        actions={{
                            onChange: (next) =>
                                actions.onChange(next as StaticEffect),
                            onRemove: actions.onRemove,
                        }}
                    />
                )}
            />
        </>
    );
}

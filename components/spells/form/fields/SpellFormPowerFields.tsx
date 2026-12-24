'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';

import { AdvancedPowerFields } from './power/AdvancedPowerFields';
import { ExplodingField } from './power/ExplodingField';
import { TemplateZoneFields } from './power/TemplateZoneFields';
import type { SpellFormFieldsProps } from './SpellFormBasicFields';
import { SpellTargetingFields } from './SpellTargetingFields';

import type { SpellMagicFieldsProps } from '@/components/systems';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Label } from '@/components/ui/label';

export interface SpellMagicSystem {
    conditions: SpellMagicFieldsProps['conditions'];
    normalise: SpellMagicFieldsProps['normalise'];
    Fields: ComponentType<SpellMagicFieldsProps>;
}

export function SpellFormPowerFields({
    formData,
    setFormData,
    classesEnabled = false,
    magic,
    variables = [],
    utility = false,
}: SpellFormFieldsProps & {
    classesEnabled?: boolean;
    variables?: string[];
    magic?: SpellMagicSystem;
    utility?: boolean;
}) {
    const tp = useTranslations('spellEditor.power');

    const { targeting, resolution } = formData;

    const hasAdvanced =
        classesEnabled ||
        formData.fixedDice !== undefined ||
        formData.damageBonus != null;

    return (
        <div className="ds-fields [&>*]:min-w-0">
            <div className="ds-span">
                <Label htmlFor="dice">{tp('baseDice')}</Label>
                <BoundedNumberInput
                    id="dice"
                    min={0}
                    max={40}
                    value={formData.dice}
                    onCommit={(dice) => setFormData({ ...formData, dice })}
                    className="w-24"
                />
                <p className="mt-1 text-sm text-muted-foreground">
                    {tp('baseDiceHint')}
                </p>
            </div>
            <ExplodingField
                formData={formData}
                setFormData={setFormData}
                variables={variables}
            />
            {magic && (
                <magic.Fields
                    formData={formData}
                    setFormData={setFormData}
                    conditions={magic.conditions}
                    normalise={magic.normalise}
                />
            )}
            {!utility && (
                <SpellTargetingFields
                    value={{ targeting, resolution }}
                    onChange={(next) => setFormData({ ...formData, ...next })}
                    classesEnabled={classesEnabled}
                    magic={!!magic}
                    variables={variables}
                >
                    {targeting.kind === 'template' && (
                        <TemplateZoneFields
                            zone={targeting.zone}
                            onChange={(zone) =>
                                setFormData({
                                    ...formData,
                                    targeting: { ...targeting, zone },
                                })
                            }
                            variables={variables}
                        />
                    )}
                </SpellTargetingFields>
            )}
            <AdvancedPowerFields
                formData={formData}
                setFormData={setFormData}
                shown={!magic && hasAdvanced}
            />
        </div>
    );
}

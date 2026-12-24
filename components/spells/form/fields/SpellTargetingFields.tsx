'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { resolutionKeysOf, TARGETING_KINDS } from '../spell-form-defaults';
import { RANGED_KINDS, targetingOf } from '../targeting-of';
import { labelOptions } from './label-options';
import { NumberOrFormulaInput } from './NumberOrFormulaInput';
import { SpellResolutionFields } from './SpellResolutionFields';
import { SpellTargetFilterFields } from './SpellTargetFilterFields';
import { GroupTargetFields } from './targeting/GroupTargetFields';
import { TemplateShapeFields } from './targeting/TemplateShapeFields';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import { TARGETING_BOUNDS } from '@/lib/utils/spells/model/schema';
import type { SpellResolution, SpellTargeting } from '@/types/spells';

export { targetingOf };

export interface TargetingValue {
    targeting: SpellTargeting;
    resolution: SpellResolution;
}

interface SpellTargetingFieldsProps {
    value: TargetingValue;
    onChange: (value: TargetingValue) => void;
    classesEnabled?: boolean;
    magic?: boolean;
    idPrefix?: string;
    variables?: string[];
    children?: ReactNode;
}

/** `children` render between the targeting block and the check (the template zone switch lives there). */
export function SpellTargetingFields({
    value,
    onChange,
    classesEnabled = false,
    magic = false,
    idPrefix = '',
    variables = [],
    children,
}: SpellTargetingFieldsProps) {
    const t = useTranslator();

    const tp = useTranslations('spellEditor.power');

    const { targeting, resolution } = value;

    const id = (name: string) => (idPrefix ? `${idPrefix}.${name}` : name);

    const setTargeting = (next: SpellTargeting) =>
        onChange({ ...value, targeting: next });

    const resolutionOptions = labelOptions(
        t,
        resolutionKeysOf(magic),
        'spellEditor.power.resolution'
    );

    return (
        <>
            <div className="col-span-2">
                <Label htmlFor={id('targeting')}>{tp('targets')}</Label>
                <SelectField
                    id={id('targeting')}
                    value={targeting.kind}
                    onValueChange={(kind) =>
                        setTargeting(
                            targetingOf(kind, targeting, classesEnabled)
                        )
                    }
                    placeholder={tp('targets')}
                    options={labelOptions(
                        t,
                        TARGETING_KINDS,
                        'spells.targeting'
                    )}
                />
            </div>
            {targeting.kind === 'template' && (
                <TemplateShapeFields
                    targeting={targeting}
                    onChange={setTargeting}
                    classesEnabled={classesEnabled}
                    id={id}
                    variables={variables}
                />
            )}
            {(targeting.kind === 'area' || targeting.kind === 'template') && (
                <GroupTargetFields
                    targeting={targeting}
                    onChange={setTargeting}
                    id={id}
                    variables={variables}
                />
            )}
            {RANGED_KINDS.includes(targeting.kind) &&
                !(
                    targeting.kind === 'template' &&
                    targeting.shape === 'emanation'
                ) && (
                    <div className="col-span-2">
                        <Label htmlFor="spell-range">{tp('range')}</Label>
                        <NumberOrFormulaInput
                            id={id('spell-range')}
                            bounds={{
                                min: TARGETING_BOUNDS.range[0],
                                max: TARGETING_BOUNDS.range[1],
                                step: 5,
                            }}
                            optional
                            placeholder={tp('rangePlaceholder')}
                            value={
                                (
                                    targeting as {
                                        range?: number | { formula: string };
                                    }
                                ).range
                            }
                            variables={variables}
                            onChange={(range) =>
                                setTargeting({
                                    ...targeting,
                                    range,
                                } as SpellTargeting)
                            }
                        />
                    </div>
                )}
            {(targeting.kind === 'ally' ||
                targeting.kind === 'enemy' ||
                targeting.kind === 'area' ||
                targeting.kind === 'template') && (
                <SpellTargetFilterFields
                    idPrefix={id('filter')}
                    value={targeting.filter}
                    onChange={(filter) => {
                        const { filter: _f, ...rest } = targeting;

                        setTargeting(
                            (filter
                                ? { ...rest, filter }
                                : rest) as SpellTargeting
                        );
                    }}
                />
            )}
            {children}
            <SpellResolutionFields
                value={value}
                onChange={onChange}
                options={
                    classesEnabled || resolution.kind === 'attack'
                        ? resolutionOptions
                        : resolutionOptions.filter((o) => o.value !== 'attack')
                }
                id={id}
            />
        </>
    );
}

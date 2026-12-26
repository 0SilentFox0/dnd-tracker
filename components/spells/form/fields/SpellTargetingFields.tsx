'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { resolutionKeysOf, TARGETING_KINDS } from '../spell-form-defaults';
import { RANGED_KINDS, targetingOf } from '../targeting-of';
import { GroupTargetFields } from './targeting/GroupTargetFields';
import { TargetRangeField } from './targeting/TargetRangeField';
import { TemplateShapeFields } from './targeting/TemplateShapeFields';
import { labelOptions } from './label-options';
import { SpellResolutionFields } from './SpellResolutionFields';
import { SpellTargetFilterFields } from './SpellTargetFilterFields';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { ForeignSaveNote } from '@/components/abilities/fields/ForeignSaveNote';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SpellResolution, SpellTargeting } from '@/types/content/spells';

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

function CheckFields({
    value,
    onChange,
    classesEnabled,
    magic,
    id,
}: Required<
    Pick<
        SpellTargetingFieldsProps,
        'value' | 'onChange' | 'classesEnabled' | 'magic'
    >
> & { id: (name: string) => string }) {
    const t = useTranslator();

    const { offers } = useAbilityComposition(useAbilityEditor().campaignId);

    const { kind } = value.resolution;

    const keys = resolutionKeysOf(magic, kind, offers).filter(
        (key) => classesEnabled || kind === 'attack' || key !== 'attack'
    );

    return (
        <>
            <SpellResolutionFields
                value={value}
                onChange={onChange}
                options={labelOptions(t, keys, 'spellEditor.power.resolution')}
                classesEnabled={classesEnabled}
                id={id}
            />
            <ForeignSaveNote value={{ kind }} />
        </>
    );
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

    const { targeting } = value;

    const id = (name: string) => (idPrefix ? `${idPrefix}.${name}` : name);

    const setTargeting = (next: SpellTargeting) =>
        onChange({ ...value, targeting: next });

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
                    <TargetRangeField
                        id={id('spell-range')}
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
            <CheckFields
                value={value}
                onChange={onChange}
                classesEnabled={classesEnabled}
                magic={magic}
                id={id}
            />
        </>
    );
}

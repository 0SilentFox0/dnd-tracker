'use client';

import type { ReactNode } from 'react';

import {
    AREA_SIDE_KEYS,
    resolutionKeysOf,
    SPELL_SIDE_KEYS,
    TARGETING_KINDS,
    TEMPLATE_SHAPE_KEYS,
} from '../spell-form-defaults';
import { RANGED_KINDS, targetingOf } from '../targeting-of';
import { NumberOrFormulaInput } from './NumberOrFormulaInput';
import { SpellResolutionFields } from './SpellResolutionFields';
import { SpellTargetFilterFields } from './SpellTargetFilterFields';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/use-translator';
import {
    castLabel,
    isCastValue,
} from '@/lib/utils/abilities/schema/cast-value';
import { TARGETING_BOUNDS } from '@/lib/utils/spells/model/schema';
import type { TemplateShape } from '@/types/battle-grid';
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

    const { targeting, resolution } = value;

    const id = (name: string) => (idPrefix ? `${idPrefix}.${name}` : name);

    const tp = (key: string, values?: Record<string, string | number>) =>
        t(`spellEditor.power.${key}`, values);

    const options = (keys: string[], prefix: string) =>
        keys.map((k) => ({ value: k, label: t(`${prefix}.${k}`) }));

    const resolutionOptions = options(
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
                        onChange({
                            ...value,
                            targeting: targetingOf(
                                kind,
                                targeting,
                                classesEnabled
                            ),
                        })
                    }
                    placeholder={tp('targets')}
                    options={options(TARGETING_KINDS, 'spells.targeting')}
                />
            </div>
            {targeting.kind === 'template' && (
                <>
                    <div>
                        <Label htmlFor={id('template-shape')}>
                            {tp('shape')}
                        </Label>
                        <SelectField
                            id={id('template-shape')}
                            value={targeting.shape}
                            onValueChange={(shape) =>
                                onChange({
                                    ...value,
                                    targeting: {
                                        ...targeting,
                                        shape: shape as TemplateShape,
                                        hollow:
                                            shape === 'circle'
                                                ? targeting.hollow
                                                : undefined,
                                        exact:
                                            shape === 'circle'
                                                ? (targeting.exact ??
                                                  (classesEnabled || undefined))
                                                : undefined,
                                        ...(shape === 'emanation' && {
                                            range: undefined,
                                        }),
                                    },
                                })
                            }
                            placeholder={tp('shape')}
                            options={options(
                                TEMPLATE_SHAPE_KEYS,
                                'spells.shapes'
                            )}
                        />
                    </div>
                    <div>
                        <Label htmlFor={id('template-size')}>
                            {tp('size')}
                        </Label>
                        <NumberOrFormulaInput
                            id={id('template-size')}
                            bounds={{
                                min: TARGETING_BOUNDS.size[0],
                                max: TARGETING_BOUNDS.size[1],
                            }}
                            value={targeting.size}
                            variables={variables}
                            onChange={(v) =>
                                v !== undefined &&
                                onChange({
                                    ...value,
                                    targeting: { ...targeting, size: v },
                                })
                            }
                        />
                    </div>
                </>
            )}
            {targeting.kind === 'template' && targeting.shape === 'circle' && (
                <div className="col-span-2 flex items-center gap-2">
                    <Switch
                        id={id('template-exact')}
                        checked={!!targeting.exact}
                        onCheckedChange={(on) =>
                            onChange({
                                ...value,
                                targeting: {
                                    ...targeting,
                                    exact: on || undefined,
                                },
                            })
                        }
                    />
                    <Label htmlFor={id('template-exact')}>{tp('exact')}</Label>
                </div>
            )}
            {targeting.kind === 'template' && targeting.shape === 'circle' && (
                <div className="col-span-2 flex items-center gap-2">
                    <Switch
                        id={id('template-hollow')}
                        checked={!!targeting.hollow}
                        onCheckedChange={(on) =>
                            onChange({
                                ...value,
                                targeting: {
                                    ...targeting,
                                    hollow: on || undefined,
                                },
                            })
                        }
                    />
                    <Label htmlFor={id('template-hollow')}>
                        {tp('hollow')}
                    </Label>
                </div>
            )}
            {(targeting.kind === 'area' || targeting.kind === 'template') && (
                <>
                    <div>
                        <Label htmlFor={id('targeting-side')}>
                            {tp(
                                targeting.kind === 'template'
                                    ? 'sideNoMap'
                                    : 'side'
                            )}
                        </Label>
                        <SelectField
                            id={id('targeting-side')}
                            value={targeting.side}
                            onValueChange={(side) =>
                                onChange({
                                    ...value,
                                    targeting:
                                        targeting.kind === 'template'
                                            ? {
                                                  ...targeting,
                                                  side: side as
                                                      | 'ally'
                                                      | 'enemy'
                                                      | 'all',
                                              }
                                            : {
                                                  ...targeting,
                                                  side: side as
                                                      | 'ally'
                                                      | 'enemy',
                                              },
                                })
                            }
                            placeholder={tp('side')}
                            options={options(
                                targeting.kind === 'template'
                                    ? SPELL_SIDE_KEYS
                                    : AREA_SIDE_KEYS,
                                'spellEditor.power.sides'
                            )}
                        />
                    </div>
                    <div>
                        <Label htmlFor={id('targeting-max')}>
                            {tp(
                                targeting.kind === 'template'
                                    ? 'maxTargetsNoMap'
                                    : 'maxTargets'
                            )}
                        </Label>
                        {isCastValue(targeting.maxTargets) ? (
                            <p
                                id={id('targeting-max')}
                                className="text-muted-foreground text-sm"
                            >
                                {castLabel(targeting.maxTargets)}
                            </p>
                        ) : (
                            <NumberOrFormulaInput
                                id={id('targeting-max')}
                                bounds={{
                                    min: TARGETING_BOUNDS.maxTargets[0],
                                    max: TARGETING_BOUNDS.maxTargets[1],
                                }}
                                value={targeting.maxTargets}
                                variables={variables}
                                onChange={(v) =>
                                    v !== undefined &&
                                    onChange({
                                        ...value,
                                        targeting: {
                                            ...targeting,
                                            maxTargets: v,
                                        },
                                    })
                                }
                            />
                        )}
                    </div>
                </>
            )}
            {targeting.kind === 'area' && (
                <div className="col-span-2 flex items-center gap-2">
                    <Switch
                        id={id('targeting-chain')}
                        checked={!!targeting.chain}
                        onCheckedChange={(on) =>
                            onChange({
                                ...value,
                                targeting: {
                                    ...targeting,
                                    chain: on || undefined,
                                },
                            })
                        }
                    />
                    <Label htmlFor={id('targeting-chain')}>{tp('chain')}</Label>
                </div>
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
                                onChange({
                                    ...value,
                                    targeting: {
                                        ...targeting,
                                        range,
                                    } as SpellTargeting,
                                })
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

                        onChange({
                            ...value,
                            targeting: (filter
                                ? { ...rest, filter }
                                : rest) as SpellTargeting,
                        });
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

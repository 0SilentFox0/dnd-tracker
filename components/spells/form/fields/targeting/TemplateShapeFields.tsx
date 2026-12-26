'use client';

import { useTranslations } from 'next-intl';

import { TEMPLATE_SHAPE_KEYS } from '../../spell-form-defaults';
import { labelOptions } from '../label-options';
import { NumberOrFormulaInput } from '../NumberOrFormulaInput';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { TARGETING_BOUNDS } from '@/lib/utils/spells/model/schema';
import type { TemplateShape } from '@/types/battle/grid';
import type { SpellTargeting } from '@/types/content/spells';

type TemplateTargeting = Extract<SpellTargeting, { kind: 'template' }>;

interface TemplateShapeFieldsProps {
    targeting: TemplateTargeting;
    onChange: (targeting: TemplateTargeting) => void;
    classesEnabled: boolean;
    id: (name: string) => string;
    variables: string[];
}

export function TemplateShapeFields({
    targeting,
    onChange,
    classesEnabled,
    id,
    variables,
}: TemplateShapeFieldsProps) {
    const t = useTranslator();

    const tp = useTranslations('spellEditor.power');

    const setShape = (shape: TemplateShape) =>
        onChange({
            ...targeting,
            shape,
            hollow: shape === 'circle' ? targeting.hollow : undefined,
            exact:
                shape === 'circle'
                    ? (targeting.exact ?? (classesEnabled || undefined))
                    : undefined,
            ...(shape === 'emanation' && { range: undefined }),
        });

    return (
        <>
            <div>
                <Label htmlFor={id('template-shape')}>{tp('shape')}</Label>
                <SelectField
                    id={id('template-shape')}
                    value={targeting.shape}
                    onValueChange={(shape) => setShape(shape as TemplateShape)}
                    placeholder={tp('shape')}
                    options={labelOptions(
                        t,
                        TEMPLATE_SHAPE_KEYS,
                        'spells.shapes'
                    )}
                />
            </div>
            <div>
                <Label htmlFor={id('template-size')}>{tp('size')}</Label>
                <NumberOrFormulaInput
                    id={id('template-size')}
                    bounds={{
                        min: TARGETING_BOUNDS.size[0],
                        max: TARGETING_BOUNDS.size[1],
                    }}
                    value={targeting.size}
                    variables={variables}
                    onChange={(v) =>
                        v !== undefined && onChange({ ...targeting, size: v })
                    }
                />
            </div>
            {targeting.shape === 'circle' && (
                <>
                    <div className="col-span-2 flex items-center gap-2">
                        <Switch
                            id={id('template-exact')}
                            checked={!!targeting.exact}
                            onCheckedChange={(on) =>
                                onChange({
                                    ...targeting,
                                    exact: on || undefined,
                                })
                            }
                        />
                        <Label htmlFor={id('template-exact')}>
                            {tp('exact')}
                        </Label>
                    </div>
                    <div className="col-span-2 flex items-center gap-2">
                        <Switch
                            id={id('template-hollow')}
                            checked={!!targeting.hollow}
                            onCheckedChange={(on) =>
                                onChange({
                                    ...targeting,
                                    hollow: on || undefined,
                                })
                            }
                        />
                        <Label htmlFor={id('template-hollow')}>
                            {tp('hollow')}
                        </Label>
                    </div>
                </>
            )}
        </>
    );
}

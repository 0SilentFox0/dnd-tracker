'use client';

import { useTranslations } from 'next-intl';

import { NumberOrFormulaInput } from '../NumberOrFormulaInput';
import type { SpellFormFieldsProps } from '../SpellFormBasicFields';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { SpellCastingTime } from '@/lib/utils/spells/model/schema';

export function ExplodingField({
    formData,
    setFormData,
    variables,
}: SpellFormFieldsProps & { variables: string[] }) {
    const tp = useTranslations('spellEditor.power');

    const exploding = formData.casting?.exploding;

    const setExploding = (next: SpellCastingTime['exploding']) => {
        const { exploding: _old, ...rest } = formData.casting ?? {};

        const casting = next ? { ...rest, exploding: next } : rest;

        setFormData({
            ...formData,
            casting: Object.keys(casting).length ? casting : undefined,
        });
    };

    return (
        <div className="ds-span">
            <Label variant="plain" className="flex items-center gap-2">
                <Checkbox
                    id="exploding-on"
                    checked={!!exploding}
                    onCheckedChange={(on) =>
                        setExploding(on === true ? {} : undefined)
                    }
                />
                {tp('exploding')}
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
                {tp('explodingHint')}
            </p>
            {exploding && (
                <div className="mt-2">
                    <Label htmlFor="exploding-max">{tp('explodingMax')}</Label>
                    <NumberOrFormulaInput
                        id="exploding-max"
                        bounds={{ min: 0, max: 10 }}
                        optional
                        value={exploding.max}
                        variables={variables}
                        onChange={(max) =>
                            setExploding(max === undefined ? {} : { max })
                        }
                    />
                </div>
            )}
        </div>
    );
}

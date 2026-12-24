'use client';

import type { ComponentProps } from 'react';
import { useTranslations } from 'next-intl';

import { NumberOrFormulaInput } from '../NumberOrFormulaInput';

import { Label } from '@/components/ui/label';
import { TARGETING_BOUNDS } from '@/lib/utils/spells/model/schema';

type TargetRangeFieldProps = Pick<
    ComponentProps<typeof NumberOrFormulaInput>,
    'id' | 'value' | 'variables' | 'onChange'
>;

export function TargetRangeField(props: TargetRangeFieldProps) {
    const tp = useTranslations('spellEditor.power');

    return (
        <div className="col-span-2">
            <Label htmlFor="spell-range">{tp('range')}</Label>
            <NumberOrFormulaInput
                {...props}
                bounds={{
                    min: TARGETING_BOUNDS.range[0],
                    max: TARGETING_BOUNDS.range[1],
                    step: 5,
                }}
                optional
                placeholder={tp('rangePlaceholder')}
            />
        </div>
    );
}

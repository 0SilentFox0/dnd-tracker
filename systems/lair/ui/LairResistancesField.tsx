'use client';

import { useTranslations } from 'next-intl';

import type { UnitFieldProps } from '@/components/systems/types';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';

export function LairResistancesField({ formData, onChange }: UnitFieldProps) {
    const t = useTranslations('units.statblock');

    const block = formData.statblock ?? {};

    return (
        <div>
            <Label htmlFor="lair-resistances">{t('lairResistances')}</Label>
            <NumberInput
                id="lair-resistances"
                min={0}
                max={10}
                value={block.lairResistances}
                onChange={(lairResistances) =>
                    onChange({ statblock: { ...block, lairResistances } })
                }
            />
        </div>
    );
}

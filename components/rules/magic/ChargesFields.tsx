'use client';

import { useTranslations } from 'next-intl';

import { PriceTable } from './PriceTable';

import { SelectField } from '@/components/ui/select-field';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';

type Charges = MagicLayersRules['charges'];

export function ChargesFields({
    charges,
    onChange,
    ranks,
}: {
    ranks: number;
    charges: Charges;
    onChange: (charges: Charges) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    return (
        <div className="space-y-3">
            <PriceTable
                title={t('chargesUses')}
                values={charges.uses}
                ranks={ranks}
                range={[0, 20]}
                onChange={(uses) => onChange({ ...charges, uses })}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-hud-ink">{t('chargesPer')}</p>
                <SelectField
                    aria-label={t('chargesPer')}
                    className="w-52"
                    value={charges.per}
                    options={[
                        { value: 'battle', label: t('perBattle') },
                        { value: 'short', label: t('perShort') },
                        { value: 'long', label: t('perLong') },
                    ]}
                    onValueChange={(per) =>
                        onChange({
                            ...charges,
                            per: per as Charges['per'],
                        })
                    }
                />
            </div>
        </div>
    );
}

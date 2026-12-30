'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';

export function PriceTable({
    title,
    values,
    range,
    ranks,
    onChange,
}: {
    title: string;
    /** One per spell level from 1 */
    values: readonly number[];
    /** Rows shown; the values past them are kept */
    ranks: number;
    range: [min: number, max: number];
    onChange: (values: number[]) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const id = useId();

    return (
        <fieldset className="space-y-2">
            <legend className="hud-sc text-sm text-hud-soft">{title}</legend>
            <div className="grid grid-cols-3 gap-2 @lg:grid-cols-5 @3xl:grid-cols-9">
                {values.slice(0, ranks).map((value, i) => (
                    <div key={i} className="min-w-0 space-y-1">
                        <Label htmlFor={`${id}-${i}`}>
                            {t('priceLevel', { level: i + 1 })}
                        </Label>
                        <NumberInput
                            id={`${id}-${i}`}
                            className="text-center"
                            min={range[0]}
                            max={range[1]}
                            emptyValue={range[0]}
                            value={value}
                            onChange={(next: number) =>
                                onChange(
                                    values.map((v, j) => (j === i ? next : v))
                                )
                            }
                        />
                    </div>
                ))}
            </div>
        </fieldset>
    );
}

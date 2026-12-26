'use client';

import type { Dispatch, SetStateAction } from 'react';
import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SheetRest } from '@/types/characters/sheet';

/** Spent charges of the items the hero carries */
export function ItemChargeRows({
    charges,
    spent,
    onChange,
}: {
    charges: SheetRest['charges'];
    spent: Record<string, string>;
    onChange: Dispatch<SetStateAction<Record<string, string>>>;
}) {
    const t = useTranslations('rest.resources');

    return charges.map((c) => (
        <div
            key={c.key}
            className="col-span-3 grid grid-cols-[1fr_6rem] items-center gap-2"
        >
            <Label htmlFor={`res-charge-${c.key}`}>
                {t('charge', { name: c.name, uses: c.uses })}
            </Label>
            <Input
                id={`res-charge-${c.key}`}
                aria-label={t('chargeSpent', { name: c.name })}
                type="number"
                min={0}
                max={c.uses}
                value={spent[c.key] ?? ''}
                onChange={(e) =>
                    onChange((s) => ({ ...s, [c.key]: e.target.value }))
                }
            />
        </div>
    ));
}

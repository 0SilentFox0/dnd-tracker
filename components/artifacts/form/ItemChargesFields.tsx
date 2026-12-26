'use client';

import { useTranslations } from 'next-intl';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    ITEM_LIMITS,
    ITEM_REST_VALUES,
} from '@/lib/constants/content/artifacts';
import { clamp } from '@/lib/utils/common/clamp';
import type { ItemStats } from '@/lib/utils/items/item-stats';

const [MIN_CHARGES, MAX_CHARGES] = ITEM_LIMITS.charges;

interface ItemChargesFieldsProps {
    stats: ItemStats;
    onChange(patch: Partial<ItemStats>): void;
}

export function ItemChargesFields({ stats, onChange }: ItemChargesFieldsProps) {
    const t = useTranslations('artifacts.item');

    const { charges } = stats;

    const setMax = (raw: string) => {
        const n =
            raw === ''
                ? undefined
                : clamp(Math.trunc(Number(raw)), MIN_CHARGES, MAX_CHARGES);

        onChange({
            charges: n
                ? {
                      max: n,
                      rest: charges
                          ? charges.rest
                          : stats.consumable
                            ? null
                            : 'long',
                  }
                : undefined,
        });
    };

    return (
        <div className="ds-fields ds-fields--num">
            <div className="space-y-1">
                <Label
                    htmlFor="item-charges"
                    className="text-xs text-muted-foreground"
                >
                    {t('charges')}
                </Label>
                <Input
                    id="item-charges"
                    type="number"
                    min={MIN_CHARGES}
                    max={MAX_CHARGES}
                    value={charges?.max ?? ''}
                    onChange={(e) => setMax(e.target.value)}
                />
            </div>
            <div className="space-y-1">
                <Label
                    htmlFor="item-charges-rest"
                    className="text-xs text-muted-foreground"
                >
                    {t('recharge')}
                </Label>
                <SelectField
                    id="item-charges-rest"
                    triggerClassName={HUD_SELECT_TRIGGER_CLASS}
                    disabled={!charges || !!stats.consumable}
                    value={charges ? (charges.rest ?? 'none') : 'long'}
                    onValueChange={(v) =>
                        charges &&
                        onChange({
                            charges: {
                                max: charges.max,
                                rest:
                                    v === 'none'
                                        ? null
                                        : (v as 'short' | 'long'),
                            },
                        })
                    }
                    options={ITEM_REST_VALUES.map((value) => ({
                        value,
                        label: t(`rest.${value}`),
                    }))}
                />
            </div>
        </div>
    );
}

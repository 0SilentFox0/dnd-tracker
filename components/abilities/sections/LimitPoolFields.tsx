'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useAbilityEditor } from '../editor/editor-context';
import { ScaleColumnSelect } from '../fields/ScaleColumnSelect';
import type { LimitFieldsProps } from './LimitsSection';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { setLimit } from '@/lib/utils/abilities/editor-limits';
import type { Limits } from '@/lib/utils/abilities/schema';
import { ITEM_CHARGES_KEY } from '@/lib/utils/items/pools';

function ClassPoolFields({ ability, path, onChange }: LimitFieldsProps) {
    const t = useTranslations('abilities.limits');

    const pool = ability.limits?.pool;

    // an emptied cost removes the pool; the column is kept for the number typed next
    const [key, setKey] = useState(pool?.key);

    if (pool && pool.key !== key) setKey(pool.key);

    const setPool = (next: Limits['pool']) =>
        onChange(setLimit(ability, 'pool', next));

    return (
        <div className="col-span-3 space-y-1">
            <span className="text-xs text-muted-foreground">{t('pool')}</span>
            <div className="flex gap-1">
                <ScaleColumnSelect
                    id={`${path}.limits.pool.key`}
                    poolsOnly
                    value={pool?.key}
                    onChange={(key) => setPool({ key, cost: pool?.cost ?? 1 })}
                />
                <Input
                    aria-label={t('poolCost')}
                    type="number"
                    min={1}
                    max={20}
                    className="w-16"
                    value={pool?.cost ?? ''}
                    onChange={(e) =>
                        setPool(
                            e.target.value === ''
                                ? undefined
                                : {
                                      key: key ?? '',
                                      cost: Number(e.target.value),
                                  }
                        )
                    }
                />
            </div>
        </div>
    );
}

function ItemChargeFields({ ability, onChange }: LimitFieldsProps) {
    const t = useTranslations('abilities.limits');

    const pool = ability.limits?.pool;

    const spendsCharges = pool?.key === ITEM_CHARGES_KEY;

    const setCost = (cost: number | undefined) =>
        onChange(
            setLimit(
                ability,
                'pool',
                cost === undefined ? undefined : { key: ITEM_CHARGES_KEY, cost }
            )
        );

    return (
        <div className="col-span-3 space-y-1">
            <Label
                variant="plain"
                className="flex items-center gap-2 text-xs text-muted-foreground"
            >
                <Checkbox
                    aria-label={t('itemCharges')}
                    checked={spendsCharges}
                    onCheckedChange={(on) =>
                        setCost(on === true ? (pool?.cost ?? 1) : undefined)
                    }
                />
                {t('itemCharges')}
            </Label>
            {spendsCharges && (
                <NumberInput
                    aria-label={t('chargesPerUse')}
                    min={1}
                    max={20}
                    emptyValue={1}
                    className="w-16"
                    value={pool.cost}
                    onChange={setCost}
                />
            )}
        </div>
    );
}

/** What a use costs: a column of the class table, or the charges of the item */
export function LimitPoolFields(props: LimitFieldsProps) {
    const { classColumns, itemCharges } = useAbilityEditor();

    if (classColumns) return <ClassPoolFields {...props} />;

    return itemCharges ? <ItemChargeFields {...props} /> : null;
}

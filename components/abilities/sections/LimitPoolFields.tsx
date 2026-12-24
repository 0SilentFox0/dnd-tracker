'use client';

import { useTranslations } from 'next-intl';

import { useAbilityEditor } from '../editor/editor-context';
import { ScaleColumnSelect } from '../fields/ScaleColumnSelect';
import type { LimitFieldsProps } from './LimitsSection';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { setLimit } from '@/lib/utils/abilities/editor-limits';
import type { Limits } from '@/lib/utils/abilities/schema';
import { ITEM_CHARGES_KEY } from '@/lib/utils/items/pools';

function ClassPoolFields({ ability, path, onChange }: LimitFieldsProps) {
    const t = useTranslations('abilities.limits');

    const pool = ability.limits?.pool;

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
                                      key: pool?.key ?? '',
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
                <Input
                    aria-label={t('chargesPerUse')}
                    type="number"
                    min={1}
                    max={20}
                    className="w-16"
                    value={pool.cost}
                    onChange={(e) =>
                        setCost(Math.max(1, Number(e.target.value) || 1))
                    }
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

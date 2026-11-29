'use client';

import { useTranslations } from 'next-intl';

import { NumberField } from './NumberField';

import { Checkbox } from '@/components/ui/checkbox';
import type { WfrpWeaponStats } from '@/systems/wfrp/rules/equipment/stats';

export function WeaponDamageFields({
    value,
    onChange,
}: {
    value: WfrpWeaponStats;
    onChange(next: WfrpWeaponStats): void;
}) {
    const t = useTranslations('wfrpEquipmentEditor.editor');

    return (
        <>
            <NumberField
                id="wfrp-weapon-damage"
                label={t('damageFlat')}
                value={value.damage.flat}
                min={-100}
                max={100}
                onChange={(n) =>
                    onChange({
                        ...value,
                        damage: { ...value.damage, flat: n ?? 0 },
                    })
                }
            />
            <label className="flex min-h-11 items-center gap-2 text-sm">
                <Checkbox
                    checked={value.damage.addSb}
                    onCheckedChange={(c) =>
                        onChange({
                            ...value,
                            damage: { ...value.damage, addSb: c === true },
                        })
                    }
                />
                {t('addSb')}
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
                <Checkbox
                    checked={value.twoHanded}
                    onCheckedChange={(c) =>
                        onChange({ ...value, twoHanded: c === true })
                    }
                />
                {t('twoHanded')}
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
                <Checkbox
                    checked={value.bladed === true}
                    onCheckedChange={(c) =>
                        onChange({
                            ...value,
                            bladed: c === true ? true : undefined,
                        })
                    }
                />
                {t('bladed')}
            </label>
        </>
    );
}

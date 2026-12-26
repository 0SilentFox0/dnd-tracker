'use client';

import { useTranslations } from 'next-intl';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { FormField } from '@/components/ui/labeled-input';
import type { WfrpWeaponStats } from '@/systems/wfrp/rules/equipment/stats';

export function WeaponDamageFields({
    value,
    onChange,
}: {
    value: WfrpWeaponStats;
    onChange(next: WfrpWeaponStats): void;
}) {
    const t = useTranslations('wfrpEquipmentEditor.editor');

    const setFlat = (flat: number) =>
        onChange({ ...value, damage: { ...value.damage, flat } });

    return (
        <>
            <FormField label={t('damageFlat')} htmlFor="wfrp-weapon-damage">
                <BoundedNumberInput
                    id="wfrp-weapon-damage"
                    className="min-h-11"
                    value={value.damage.flat}
                    min={-100}
                    max={100}
                    onCommit={setFlat}
                    onValueChange={setFlat}
                />
            </FormField>
            <Label
                variant="plain"
                className="flex min-h-11 items-center gap-2 text-sm"
            >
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
            </Label>
            <Label
                variant="plain"
                className="flex min-h-11 items-center gap-2 text-sm"
            >
                <Checkbox
                    checked={value.twoHanded}
                    onCheckedChange={(c) =>
                        onChange({ ...value, twoHanded: c === true })
                    }
                />
                {t('twoHanded')}
            </Label>
            <Label
                variant="plain"
                className="flex min-h-11 items-center gap-2 text-sm"
            >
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
            </Label>
        </>
    );
}

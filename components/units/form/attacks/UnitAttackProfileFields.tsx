'use client';

import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { AttackType } from '@/lib/constants/battle';
import { DAMAGE_ELEMENT_OPTIONS } from '@/lib/constants/battle/damage';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { attackKindShown } from '@/lib/utils/units/attack-form';
import type { UnitAttack } from '@/types/content/units';

const DEFAULT_DAMAGE_TYPE = 'bludgeoning';

export interface UnitAttackFieldsProps {
    attack: UnitAttack;
    index: number;
    onChange: (attack: UnitAttack) => void;
}

export function UnitAttackProfileFields({
    attack,
    index,
    onChange,
}: UnitAttackFieldsProps) {
    const t = useTranslations('units.attacks');

    const tDamage = useTranslations('gameTerms.damageTypes');

    const patch = (next: Partial<UnitAttack>) =>
        onChange({ ...attack, ...next });

    return (
        <div className="ds-fields">
            <LabeledInput
                id={`attack-name-${index}`}
                label={t('name')}
                value={attack.name}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder={t('namePlaceholder')}
            />
            <div>
                <Label htmlFor={`attack-type-${index}`}>{t('kind')}</Label>
                <SelectField
                    id={`attack-type-${index}`}
                    value={attackKindShown(attack)}
                    onValueChange={(value) =>
                        patch({ type: attackKindOf(value) })
                    }
                    placeholder={t('kindPlaceholder')}
                    options={[
                        { value: AttackType.MELEE, label: t('kinds.melee') },
                        { value: AttackType.RANGED, label: t('kinds.ranged') },
                    ]}
                />
            </div>
            <LabeledInput
                id={`attack-damage-dice-${index}`}
                label={t('dice')}
                value={attack.damageDice}
                onChange={(e) => patch({ damageDice: e.target.value })}
                placeholder="1d6, 2d8+3"
            />
            <div>
                <Label htmlFor={`attack-damage-type-${index}`}>
                    {t('damageType')}
                </Label>
                <SelectField
                    id={`attack-damage-type-${index}`}
                    value={attack.damageType || DEFAULT_DAMAGE_TYPE}
                    onValueChange={(value) =>
                        patch({ damageType: value || DEFAULT_DAMAGE_TYPE })
                    }
                    placeholder={t('damageTypePlaceholder')}
                    options={DAMAGE_ELEMENT_OPTIONS.map((opt) => ({
                        value: opt.value,
                        label: tDamage(opt.value),
                    }))}
                />
            </div>
            <LabeledInput
                id={`attack-range-${index}`}
                label={t('range')}
                value={attack.range || ''}
                onChange={(e) => patch({ range: e.target.value })}
                placeholder={t('rangePlaceholder')}
            />
            <LabeledInput
                id={`attack-properties-${index}`}
                label={t('properties')}
                value={attack.properties || ''}
                onChange={(e) => patch({ properties: e.target.value })}
                placeholder={t('propertiesPlaceholder')}
            />
            <div>
                <Label htmlFor={`attack-target-type-${index}`}>
                    {t('target')}
                </Label>
                <SelectField
                    id={`attack-target-type-${index}`}
                    value={attack.targetType ?? 'target'}
                    onValueChange={(value) =>
                        patch({
                            targetType: value === 'aoe' ? 'aoe' : 'target',
                        })
                    }
                    options={[
                        { value: 'target', label: t('targets.target') },
                        { value: 'aoe', label: t('targets.aoe') },
                    ]}
                />
            </div>
        </div>
    );
}

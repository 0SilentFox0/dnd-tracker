'use client';

import { useTranslations } from 'next-intl';

import type { UnitAttackFieldsProps } from './UnitAttackProfileFields';

import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { clamp } from '@/lib/utils/common/clamp';
import { attackTargets, damageShares } from '@/lib/utils/units/attack-form';

const LABEL_CLASS = 'text-xs leading-tight';

function DamageShareFields({ attack, index, onChange }: UnitAttackFieldsProps) {
    const t = useTranslations('units.attacks');

    const shares = damageShares(attack);

    return (
        <div className="space-y-2">
            <Label>{t('distribution')}</Label>
            <div className="ds-fields ds-fields--num items-end">
                {shares.map((share, i) => (
                    <LabeledInput
                        key={i}
                        id={`attack-damage-dist-${index}-${i}`}
                        label={t('targetN', { number: i + 1 })}
                        labelClassName={LABEL_CLASS}
                        type="number"
                        min={0}
                        max={100}
                        value={share}
                        onChange={(e) =>
                            onChange({
                                ...attack,
                                damageDistribution: shares.map((s, k) =>
                                    k === i
                                        ? clamp(
                                              parseInt(e.target.value, 10) || 0,
                                              0,
                                              100
                                          )
                                        : s
                                ),
                            })
                        }
                    />
                ))}
            </div>
            <p className="text-xs text-muted-foreground">
                {t('distributionHint')}
            </p>
        </div>
    );
}

export function UnitAttackNumbers(props: UnitAttackFieldsProps) {
    const { attack, index, onChange } = props;

    const t = useTranslations('units.attacks');

    const isAoe = attack.targetType === 'aoe';

    return (
        <>
            <div className="ds-fields ds-fields--num items-end">
                <LabeledInput
                    id={`attack-bonus-${index}`}
                    label={t('bonus')}
                    labelClassName={LABEL_CLASS}
                    type="number"
                    value={attack.attackBonus}
                    onChange={(e) =>
                        onChange({
                            ...attack,
                            attackBonus: parseInt(e.target.value, 10) || 0,
                        })
                    }
                />
                <LabeledInput
                    id={`attack-guaranteed-${index}`}
                    label={t('guaranteed')}
                    labelClassName={LABEL_CLASS}
                    type="number"
                    min={0}
                    value={attack.guaranteedDamage ?? ''}
                    onChange={(e) =>
                        onChange({
                            ...attack,
                            guaranteedDamage:
                                e.target.value === ''
                                    ? undefined
                                    : Math.max(0, parseInt(e.target.value, 10)),
                        })
                    }
                    placeholder={t('guaranteedPlaceholder')}
                />
                {isAoe && (
                    <LabeledInput
                        id={`attack-max-targets-${index}`}
                        label={t('maxTargets')}
                        labelClassName={LABEL_CLASS}
                        type="number"
                        min={1}
                        max={20}
                        value={attackTargets(attack)}
                        onChange={(e) =>
                            onChange({
                                ...attack,
                                maxTargets: clamp(
                                    parseInt(e.target.value, 10) || 1,
                                    1,
                                    20
                                ),
                            })
                        }
                    />
                )}
            </div>
            {isAoe && <DamageShareFields {...props} />}
        </>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import type { UnitAttackFieldsProps } from './UnitAttackProfileFields';

import { Label } from '@/components/ui/label';
import { LabeledNumberInput } from '@/components/ui/labeled-input';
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
                    <LabeledNumberInput
                        key={i}
                        id={`attack-damage-dist-${index}-${i}`}
                        label={t('targetN', { number: i + 1 })}
                        labelClassName={LABEL_CLASS}
                        min={0}
                        max={100}
                        emptyValue={0}
                        value={share}
                        onChange={(v) =>
                            onChange({
                                ...attack,
                                damageDistribution: shares.map((s, k) =>
                                    k === i ? v : s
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

export function UnitAttackNumbers(
    props: UnitAttackFieldsProps & { bonus: boolean }
) {
    const { attack, index, onChange } = props;

    const t = useTranslations('units.attacks');

    const isAoe = attack.targetType === 'aoe';

    return (
        <>
            <div className="ds-fields ds-fields--num items-end">
                {props.bonus && (
                    <LabeledNumberInput
                        id={`attack-bonus-${index}`}
                        label={t('bonus')}
                        labelClassName={LABEL_CLASS}
                        inputMode="text"
                        emptyValue={0}
                        value={attack.attackBonus}
                        onChange={(attackBonus) => onChange({ ...attack, attackBonus })}
                    />
                )}
                <LabeledNumberInput
                    id={`attack-guaranteed-${index}`}
                    label={t('guaranteed')}
                    labelClassName={LABEL_CLASS}
                    min={0}
                    value={attack.guaranteedDamage}
                    onChange={(guaranteedDamage) =>
                        onChange({ ...attack, guaranteedDamage })
                    }
                    placeholder={t('guaranteedPlaceholder')}
                />
                {isAoe && (
                    <LabeledNumberInput
                        id={`attack-max-targets-${index}`}
                        label={t('maxTargets')}
                        labelClassName={LABEL_CLASS}
                        min={1}
                        max={20}
                        emptyValue={1}
                        value={attackTargets(attack)}
                        onChange={(maxTargets) =>
                            onChange({ ...attack, maxTargets })
                        }
                    />
                )}
            </div>
            {isAoe && <DamageShareFields {...props} />}
        </>
    );
}

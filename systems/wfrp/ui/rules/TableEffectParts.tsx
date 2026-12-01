'use client';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import { clamp } from '@/lib/utils/common/clamp';
import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/constants/characteristics';
import {
    WFRP_CONDITION_KEYS,
    WFRP_CONDITION_MAX_LEVEL,
} from '@/systems/wfrp/constants/conditions';
import { MUTATION_EFFECT_LIMITS } from '@/systems/wfrp/constants/mutations';
import {
    MARKER_KEYS,
    type TableEffect,
} from '@/systems/wfrp/rules/tables/schema';

type Of<T extends TableEffect['type']> = Extract<TableEffect, { type: T }>;

interface Props<T extends TableEffect['type']> {
    effect: Of<T>;
    onChange(next: TableEffect): void;
}

const nonZero = (n: number, prev: number) => n || (prev < 0 ? -1 : 1);

export function ConditionEffectFields({
    effect,
    onChange,
}: Props<'condition'>) {
    const t = useTranslator('wfrpTables');

    const tt = useTranslator();

    return (
        <>
            <SelectField
                aria-label={t('condition')}
                value={effect.key}
                options={WFRP_CONDITION_KEYS.map((key) => ({
                    value: key,
                    label: tt(`battleWfrp.conditions.${key}.label`),
                }))}
                onValueChange={(key) =>
                    onChange({
                        ...effect,
                        key: key as typeof effect.key,
                    })
                }
                triggerClassName="min-h-11 w-40"
            />
            <BoundedNumberInput
                className="min-h-11 w-20"
                aria-label={t('levels')}
                min={1}
                max={WFRP_CONDITION_MAX_LEVEL}
                value={effect.levels}
                onCommit={(levels) => onChange({ ...effect, levels })}
            />
        </>
    );
}

export function CharacteristicEffectFields({
    effect,
    onChange,
}: Props<'characteristic'>) {
    const t = useTranslator('wfrpTables');

    const tt = useTranslator();

    return (
        <>
            <SelectField
                aria-label={t('characteristic')}
                value={effect.key}
                options={CHARACTERISTIC_KEYS.map((key) => ({
                    value: key,
                    label: tt(`gameTerms.characteristics.${key}.short`),
                }))}
                onValueChange={(key) =>
                    onChange({
                        ...effect,
                        key: key as typeof effect.key,
                    })
                }
                triggerClassName="min-h-11 w-40"
            />
            <BoundedNumberInput
                className="min-h-11 w-20"
                aria-label={t('amount')}
                min={-MUTATION_EFFECT_LIMITS.characteristic}
                max={MUTATION_EFFECT_LIMITS.characteristic}
                value={effect.amount}
                onCommit={(amount) =>
                    onChange({
                        ...effect,
                        amount: nonZero(amount, effect.amount),
                    })
                }
            />
        </>
    );
}

export function MarkerEffectFields({ effect, onChange }: Props<'marker'>) {
    const t = useTranslator('wfrpTables');

    return (
        <>
            <SelectField
                aria-label={t('marker')}
                value={effect.key}
                options={MARKER_KEYS.map((key) => ({
                    value: key,
                    label: t(`markers.${key}`),
                }))}
                onValueChange={(key) =>
                    onChange({ ...effect, key: key as typeof effect.key })
                }
                triggerClassName="min-h-11 w-40"
            />
            <Input
                type="number"
                className="min-h-11 w-20"
                aria-label={t('rounds')}
                min={1}
                max={20}
                value={effect.rounds ?? ''}
                onChange={(e) => {
                    const { rounds: _drop, ...rest } = effect;

                    const n = Math.trunc(Number(e.target.value));

                    onChange(
                        e.target.value === '' || !Number.isFinite(n)
                            ? rest
                            : {
                                  ...rest,
                                  rounds: clamp(n, 1, 20),
                              }
                    );
                }}
            />
            <Input
                className="min-h-11 w-28"
                aria-label={t('roundsFormula')}
                placeholder="1d10 - TB"
                maxLength={20}
                value={effect.roundsFormula ?? ''}
                onChange={(e) => {
                    const { roundsFormula: _drop, ...rest } = effect;

                    onChange(
                        e.target.value === ''
                            ? rest
                            : { ...rest, roundsFormula: e.target.value }
                    );
                }}
            />
        </>
    );
}

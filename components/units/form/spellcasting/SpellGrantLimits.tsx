'use client';

import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { LabeledNumberInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import type { UnitSpellcasting } from '@/types/content/units';

export type SpellGrant = UnitSpellcasting['spells'][number];

const LIMIT_KEYS = ['will', 'battle', 'recharge'] as const;

const RECHARGE_FROM = [4, 5, 6] as const;

const limitOf = (grant: SpellGrant): (typeof LIMIT_KEYS)[number] => {
    if (grant.recharge) return 'recharge';

    return grant.perBattle ? 'battle' : 'will';
};

const limitPatch = (grant: SpellGrant, limit: string): Partial<SpellGrant> => {
    if (limit === 'recharge')
        return { perBattle: 1, recharge: grant.recharge ?? 5 };

    return {
        perBattle: limit === 'will' ? undefined : (grant.perBattle ?? 1),
        recharge: undefined,
    };
};

interface SpellGrantLimitsProps {
    grant: SpellGrant;
    index: number;
    name: string;
    onPatch: (patch: Partial<SpellGrant>) => void;
}

export function SpellGrantLimits({
    grant,
    index,
    name,
    onPatch,
}: SpellGrantLimitsProps) {
    const t = useTranslations('units.spellcasting');

    return (
        <>
            <div>
                <Label htmlFor={`grant-limit-${index}`}>{t('usage')}</Label>
                <SelectField
                    id={`grant-limit-${index}`}
                    value={limitOf(grant)}
                    options={LIMIT_KEYS.map((value) => ({
                        value,
                        label: t(`limits.${value}`),
                    }))}
                    onValueChange={(v) => onPatch(limitPatch(grant, v))}
                />
            </div>
            {grant.perBattle !== undefined && (
                <LabeledNumberInput
                    key={index}
                    id={`grant-count-${index}`}
                    label={t('usesPerBattle', { name })}
                    value={grant.perBattle}
                    min={1}
                    max={9}
                    emptyValue={1}
                    onChange={(perBattle) =>
                        onPatch({
                            perBattle,
                            recharge:
                                perBattle === 1 ? grant.recharge : undefined,
                        })
                    }
                />
            )}
            {grant.recharge !== undefined && (
                <div>
                    <Label htmlFor={`grant-recharge-${index}`}>
                        {t('recharge')}
                    </Label>
                    <SelectField
                        id={`grant-recharge-${index}`}
                        value={String(grant.recharge)}
                        options={RECHARGE_FROM.map((v) => ({
                            value: String(v),
                            label: `${v}–6`,
                        }))}
                        onValueChange={(v) =>
                            onPatch({
                                perBattle: 1,
                                recharge: Number(
                                    v
                                ) as (typeof RECHARGE_FROM)[number],
                            })
                        }
                    />
                </div>
            )}
        </>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import type { FeatPrerequisiteFieldsProps } from '@/components/systems/types';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { useTranslator } from '@/lib/hooks/systems-kit';
import { toggleItem } from '@/lib/utils/common/collections';
import { CHOICE_LIMITS } from '@/systems/d20/constants/choices';
import type { FeatPrerequisite } from '@/systems/d20/types/choices';

const DEFAULT_MIN_SCORE = 13;

export function FeatPrerequisiteFields({
    value: stored,
    onChange,
}: FeatPrerequisiteFieldsProps) {
    const value = stored as FeatPrerequisite;

    const t = useTranslations('feats');

    const tg = useTranslator('gameTerms');

    const { scores } = value;

    const abilities = scores?.abilities ?? [];

    const toggleAbility = (a: AbilityKey) => {
        const next = toggleItem(abilities, a);

        onChange({
            ...value,
            scores:
                next.length > 0
                    ? {
                          abilities: next,
                          min: scores?.min ?? DEFAULT_MIN_SCORE,
                      }
                    : undefined,
        });
    };

    return (
        <>
            <Label variant="plain" className="flex items-center gap-2 text-sm">
                {t('form.minLevel')}
                <Input
                    type="number"
                    min={1}
                    max={MAX_CLASS_LEVEL}
                    className="w-20"
                    value={value.level ?? ''}
                    onChange={(e) =>
                        onChange({
                            ...value,
                            level: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                        })
                    }
                />
            </Label>
            <div className="flex flex-wrap items-center gap-3 text-sm">
                <span>{t('form.scoreMin')}</span>
                <NumberInput
                    min={1}
                    max={CHOICE_LIMITS.max}
                    emptyValue={DEFAULT_MIN_SCORE}
                    className="w-20"
                    aria-label={t('form.scoreMinAria')}
                    disabled={abilities.length === 0}
                    value={scores?.min ?? DEFAULT_MIN_SCORE}
                    onChange={(min) =>
                        scores &&
                        onChange({ ...value, scores: { ...scores, min } })
                    }
                />
                {ABILITY_KEYS.map((a) => (
                    <Label
                        variant="plain"
                        key={a}
                        className="flex items-center gap-1"
                    >
                        <Checkbox
                            checked={abilities.includes(a)}
                            onCheckedChange={() => toggleAbility(a)}
                        />
                        {tg(`abilities.${a}.label`)}
                    </Label>
                ))}
            </div>
        </>
    );
}

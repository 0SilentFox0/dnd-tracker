'use client';

import { useTranslations } from 'next-intl';

import type { FeatSectionProps } from './FeatBasicsTab';

import { HudSection } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { CHOICE_LIMITS } from '@/lib/constants/choices';
import { MAX_CLASS_LEVEL } from '@/lib/constants/classes';
import { useTranslator } from '@/lib/i18n/use-translator';
import { toggleItem } from '@/lib/utils/common/collections';
import type { FeatFormData } from '@/types/choices';

type Prerequisite = FeatFormData['prerequisite'];

const DEFAULT_MIN_SCORE = 13;

function LevelAndScoreFields({
    value,
    onChange,
}: {
    value: Prerequisite;
    onChange: (next: Prerequisite) => void;
}) {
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
                <Input
                    type="number"
                    min={1}
                    max={CHOICE_LIMITS.max}
                    className="w-20"
                    aria-label={t('form.scoreMinAria')}
                    disabled={abilities.length === 0}
                    value={scores?.min ?? DEFAULT_MIN_SCORE}
                    onChange={(e) =>
                        scores &&
                        onChange({
                            ...value,
                            scores: {
                                ...scores,
                                min:
                                    Number(e.target.value) || DEFAULT_MIN_SCORE,
                            },
                        })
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

export function FeatPrerequisiteSection({
    data,
    patch,
    advancement,
}: FeatSectionProps) {
    const t = useTranslations('feats');

    const prereq = data.prerequisite;

    const setPrereq = (next: Prerequisite) =>
        patch({
            prerequisite: Object.fromEntries(
                Object.entries(next).filter(([, v]) => v !== undefined)
            ),
        });

    return (
        <HudSection title={t('form.prerequisites')}>
            <div className="ds-fields">
                <fieldset className="ds-span space-y-2">
                    <legend className="sr-only">
                        {t('form.prerequisites')}
                    </legend>
                    {!advancement && (
                        <LevelAndScoreFields
                            value={prereq}
                            onChange={setPrereq}
                        />
                    )}
                    <Input
                        aria-label={t('form.prereqText')}
                        placeholder={t('form.prereqTextPlaceholder')}
                        value={prereq.text ?? ''}
                        onChange={(e) =>
                            setPrereq({
                                ...prereq,
                                text: e.target.value || undefined,
                            })
                        }
                    />
                </fieldset>
                <Label
                    variant="plain"
                    className="ds-span flex items-center gap-2 text-sm"
                >
                    <Checkbox
                        checked={data.repeatable}
                        onCheckedChange={(on) =>
                            patch({ repeatable: on === true })
                        }
                    />
                    {t('form.repeatable')}
                </Label>
            </div>
        </HudSection>
    );
}

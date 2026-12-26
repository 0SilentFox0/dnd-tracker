'use client';

import { useTranslations } from 'next-intl';

import { OptionButton } from '@/components/hud/OptionButton';
import type { LineageVariantFieldProps } from '@/components/systems/types';
import { Input } from '@/components/ui/input';
import { subraceOptions } from '@/systems/d20/rules/choices/sources/subrace-options';

export function QuizSubraceField({
    race,
    basicInfo: { data, set },
}: LineageVariantFieldProps) {
    const names = subraceOptions(race);

    const t = useTranslations('characters.form.basic');

    const value = data.subrace || '';

    const onChange = (next: string) => set('subrace', next);

    return (
        <div className="space-y-2">
            <div
                role="radiogroup"
                aria-label={t('subrace')}
                className="grid grid-cols-2 gap-2"
            >
                {names.map((name) => (
                    <OptionButton
                        key={name}
                        role="radio"
                        variant="form"
                        checked={value === name}
                        onClick={() => onChange(value === name ? '' : name)}
                        text={{ title: name }}
                    />
                ))}
            </div>
            <Input
                aria-label={t('subraceCustomPlaceholder')}
                placeholder={t('subraceCustomPlaceholder')}
                value={names.includes(value) ? '' : value}
                onChange={(e) => onChange(e.target.value)}
            />
        </div>
    );
}

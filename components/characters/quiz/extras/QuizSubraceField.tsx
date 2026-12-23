'use client';

import { useTranslations } from 'next-intl';

import { OptionButton } from '@/components/hud/OptionButton';
import { Input } from '@/components/ui/input';

interface QuizSubraceFieldProps {
    options: string[];
    value: string;
    onChange: (value: string) => void;
}

export function QuizSubraceField({
    options,
    value,
    onChange,
}: QuizSubraceFieldProps) {
    const t = useTranslations('characters.form.basic');

    return (
        <div className="space-y-2">
            <div
                role="radiogroup"
                aria-label={t('subrace')}
                className="grid grid-cols-2 gap-2"
            >
                {options.map((name) => (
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
                value={options.includes(value) ? '' : value}
                onChange={(e) => onChange(e.target.value)}
            />
        </div>
    );
}

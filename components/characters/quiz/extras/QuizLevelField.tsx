'use client';

import { useTranslations } from 'next-intl';
import { Minus, Plus } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { clamp } from '@/lib/utils/common/clamp';

interface QuizLevelFieldProps {
    value: number;
    max: number;
    disabled?: boolean;
    onChange: (level: number) => void;
}

export function QuizLevelField({
    value,
    max,
    disabled = false,
    onChange,
}: QuizLevelFieldProps) {
    const t = useTranslations('characters.form.basic');

    const tq = useTranslations('characterQuiz.level');

    const set = (raw: number) => onChange(clamp(raw, 1, max));

    return (
        <div className="quiz-level">
            <HudIconButton
                size="md"
                aria-label={tq('down')}
                disabled={disabled || value <= 1}
                onClick={() => set(value - 1)}
            >
                <Minus className="size-4" aria-hidden />
            </HudIconButton>
            <BoundedNumberInput
                aria-label={t('level')}
                value={value}
                min={1}
                max={max}
                disabled={disabled}
                onCommit={set}
            />
            <HudIconButton
                size="md"
                aria-label={tq('up')}
                disabled={disabled || value >= max}
                onClick={() => set(value + 1)}
            >
                <Plus className="size-4" aria-hidden />
            </HudIconButton>
            <span>{t('level')}</span>
        </div>
    );
}

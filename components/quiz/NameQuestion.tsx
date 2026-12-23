import { Dices } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { Input } from '@/components/ui/input';

interface NameQuestionProps {
    value: string;
    onChange(v: string): void;
    onGenerate?: () => void;
    invalid?: boolean;
    maxLength?: number;
    labels: { placeholder: string; generate: string; or?: string; hint?: string };
}

export function NameQuestion({
    value,
    onChange,
    onGenerate,
    invalid,
    maxLength,
    labels,
}: NameQuestionProps) {
    return (
        <div className="quiz-name-row">
            <Input
                value={value}
                maxLength={maxLength}
                placeholder={labels.hint ?? labels.placeholder}
                aria-label={labels.placeholder}
                aria-invalid={invalid || undefined}
                onChange={(e) => onChange(e.target.value)}
            />
            {onGenerate && labels.or && (
                <span className="quiz-or">{labels.or}</span>
            )}
            {onGenerate && (
                <HudButton
                    className="quiz-btn"
                    onClick={onGenerate}
                >
                    <Dices className="size-5" aria-hidden />
                    {labels.generate}
                </HudButton>
            )}
        </div>
    );
}

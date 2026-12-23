import { Dices } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { Input } from '@/components/ui/input';

interface NameQuestionProps {
    value: string;
    onChange(v: string): void;
    onGenerate?: () => void;
    invalid?: boolean;
    maxLength?: number;
    labels: { placeholder: string; generate: string };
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
                placeholder={labels.placeholder}
                aria-label={labels.placeholder}
                aria-invalid={invalid || undefined}
                onChange={(e) => onChange(e.target.value)}
            />
            {onGenerate && (
                <HudButton
                    className="inline-flex h-10 items-center gap-2 rounded-lg px-4 text-hud-accent-fg shadow-[inset_0_0_0_1px_var(--hud-line)]"
                    onClick={onGenerate}
                >
                    <Dices className="size-5" aria-hidden />
                    {labels.generate}
                </HudButton>
            )}
        </div>
    );
}

'use client';

import { Label } from '@/components/ui/label';
import { Radio } from '@/components/ui/radio';
import { cn } from '@/lib/utils';

export function RadioCards<T extends string>({
    name,
    label,
    value,
    options,
    onChange,
    disabled,
}: {
    name: string;
    label: string;
    value: T;
    options: readonly { value: T; label: string; hint: string }[];
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className="grid gap-2 @lg:grid-cols-2"
        >
            {options.map((option) => (
                <Label
                    variant="plain"
                    key={option.value}
                    className={cn(
                        'mb-0 flex items-start gap-3 rounded-lg border p-3 font-normal',
                        option.value === value
                            ? 'border-hud-accent bg-hud-panel-2'
                            : 'border-hud-accent/15',
                        disabled ? 'opacity-70' : 'cursor-pointer'
                    )}
                >
                    <Radio
                        name={name}
                        className="mt-1"
                        checked={option.value === value}
                        disabled={disabled}
                        onChange={() => onChange(option.value)}
                    />
                    <span className="min-w-0">
                        <span className="block text-hud-ink">
                            {option.label}
                        </span>
                        <span className="block text-sm text-hud-muted">
                            {option.hint}
                        </span>
                    </span>
                </Label>
            ))}
        </div>
    );
}

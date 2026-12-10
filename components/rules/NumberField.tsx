import { useId } from 'react';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Label } from '@/components/ui/label';

interface NumberFieldProps {
    label: string;
    value: number;
    range: [min: number, max: number];
    onCommit: (value: number) => void;
    disabled?: boolean;
    description?: string;
    decimal?: boolean;
}

/** A setting row: label and hint on the left, the input in the right column so inputs of all rows line up */
export function NumberField({
    label,
    value,
    range,
    onCommit,
    disabled,
    description,
    decimal,
}: NumberFieldProps) {
    const id = useId();

    return (
        <div
            data-slot="number-field"
            className="flex items-center justify-between gap-4"
        >
            <div className="flex min-w-0 flex-col gap-1">
                <Label htmlFor={id} className="mb-0">
                    {label}
                </Label>
                {description && (
                    <p id={`${id}-desc`} className="text-sm text-hud-muted">
                        {description}
                    </p>
                )}
            </div>
            <BoundedNumberInput
                id={id}
                value={value}
                min={range[0]}
                max={range[1]}
                onCommit={onCommit}
                disabled={disabled}
                decimal={decimal}
                aria-describedby={description ? `${id}-desc` : undefined}
                className="w-24 shrink-0 text-center"
            />
        </div>
    );
}

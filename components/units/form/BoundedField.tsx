'use client';

import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { clamp } from '@/lib/utils/common/clamp';

interface BoundedFieldProps {
    id: string;
    label: string;
    value: number | undefined;
    bounds: readonly [min: number, max: number];
    onChange: (value: number | undefined) => void;
}

export function BoundedField({
    id,
    label,
    value,
    bounds: [min, max],
    onChange,
}: BoundedFieldProps) {
    return (
        <div>
            <Label htmlFor={id}>{label}</Label>
            <NumberInput
                id={id}
                value={value}
                min={min}
                max={max}
                onChange={(v) =>
                    onChange(v === undefined ? undefined : clamp(v, min, max))
                }
            />
        </div>
    );
}

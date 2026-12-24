import type { CSSProperties } from 'react';

import { Slider } from '@/components/ui/slider';

const OPACITY_STEP = 0.05;

interface OpacityRangeProps {
    label: string;
    value: number;
    min: number;
    max?: number;
    onChange(value: number): void;
}

export function OpacityRange({
    label,
    value,
    min,
    max = 1,
    onChange,
}: OpacityRangeProps) {
    return (
        <Slider
            aria-label={label}
            className="min-w-0 flex-1"
            style={
                {
                    '--fill': `${((value - min) / (max - min)) * 100}%`,
                } as CSSProperties
            }
            value={value}
            min={min}
            max={max}
            step={OPACITY_STEP}
            onValueChange={onChange}
        />
    );
}

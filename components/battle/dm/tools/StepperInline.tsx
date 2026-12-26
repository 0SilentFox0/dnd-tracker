'use client';

import { useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { clamp } from '@/lib/utils/common/clamp';

interface StepperInlineProps {
    /** Whose number it is: a new owner or a new current value restarts the draft */
    owner: string;
    current: number;
    min: number;
    max: number;
    labels: { input: string; less: string; more: string; apply: string };
    pending: boolean;
    onApply(value: number): void;
}

/** A number the DM steps or types, sent only on confirm */
export function StepperInline({
    owner,
    current,
    min,
    max,
    labels,
    pending,
    onApply,
}: StepperInlineProps) {
    const seed = `${owner}:${current}`;

    const [state, setState] = useState({ seed, value: current });

    if (state.seed !== seed) setState({ seed, value: current });

    const { value } = state;

    const setValue = (n: number) => setState({ seed, value: n });

    return (
        <div className="flex items-center gap-1">
            <HudIconButton
                type="button"
                aria-label={labels.less}
                onClick={() => setValue(clamp(value - 1, min, max))}
            >
                <Minus className="size-4" />
            </HudIconButton>
            <BoundedNumberInput
                aria-label={labels.input}
                className="h-8 w-16 text-center"
                value={value}
                min={min}
                max={max}
                onCommit={setValue}
            />
            <HudIconButton
                type="button"
                aria-label={labels.more}
                onClick={() => setValue(clamp(value + 1, min, max))}
            >
                <Plus className="size-4" />
            </HudIconButton>
            <span className="text-xs text-[var(--hud-muted)]">/ {max}</span>
            <HudIconButton
                type="button"
                tone="muted"
                aria-label={labels.apply}
                disabled={pending || value === current}
                onClick={() => onApply(clamp(value, min, max))}
            >
                <Check className="size-4" />
            </HudIconButton>
        </div>
    );
}

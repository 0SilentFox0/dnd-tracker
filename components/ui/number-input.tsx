'use client';

import { type ComponentProps, useState } from 'react';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { clamp } from '@/lib/utils/common/clamp';

export type NumberInputProps = Omit<
    ComponentProps<typeof Input>,
    'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step'
> & {
    value: number | null | undefined;
    min?: number;
    max?: number;
    step?: number;
    decimal?: boolean;
} & (
        | {
              /** Stored when the field is left empty; without it an empty field is `undefined` */
              emptyValue: number;
              onChange: (value: number) => void;
          }
        | {
              emptyValue?: undefined;
              onChange: (value: number | undefined) => void;
          }
    );

const show = (value: number | null | undefined) =>
    value == null ? '' : String(value);

// undefined = empty field, null = unfinished input such as "-"
function parse(text: string, decimal: boolean): number | undefined | null {
    if (text.trim() === '') return undefined;

    const n = Number(decimal ? text.replace(',', '.') : text);

    if (!Number.isFinite(n)) return null;

    return decimal ? n : Math.trunc(n);
}

/** Stores a valid number on every keystroke; the typed text stays as it is until blur, so "15" passes through "1" even when the minimum is 5. */
export function NumberInput({
    value,
    onChange,
    min = -Infinity,
    max = Infinity,
    step = 1,
    decimal = false,
    emptyValue,
    inputMode = min > -Infinity && min < 0
        ? 'text'
        : decimal
          ? 'decimal'
          : 'numeric',
    onBlur,
    onKeyDown,
    ...props
}: NumberInputProps) {
    const [draft, setDraft] = useState<string | null>(null);

    const [seen, setSeen] = useState(value);

    const emit = onChange as (value: number | undefined) => void;

    const resolve = (text: string) => {
        const n = parse(text, decimal);

        if (n === undefined) return emptyValue;

        return n === null ? null : clamp(n, min, max);
    };

    if (value !== seen) {
        setSeen(value);

        if (draft !== null && resolve(draft) !== (value ?? undefined))
            setDraft(null);
    }

    const stepBy = (delta: number) => {
        const from = parse(draft ?? show(value), decimal) ?? emptyValue ?? 0;

        setDraft(null);
        emit(clamp(from + delta, min, max));
    };

    return (
        <Input
            {...props}
            className={cn('hud-num', props.className)}
            inputMode={inputMode}
            value={draft ?? show(value)}
            onChange={(e) => {
                const next = resolve(e.target.value);

                setDraft(e.target.value);

                if (next !== null) emit(next);
            }}
            onBlur={(e) => {
                setDraft(null);
                onBlur?.(e);
            }}
            onKeyDown={(e) => {
                // the number that is really stored is shown first, the next Enter submits the form
                if (e.key === 'Enter' && draft !== null) {
                    const next = resolve(draft);

                    if (next === null || next !== parse(draft, decimal)) {
                        e.preventDefault();
                        setDraft(null);
                    }
                }

                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    stepBy(e.key === 'ArrowUp' ? step : -step);
                }

                onKeyDown?.(e);
            }}
        />
    );
}

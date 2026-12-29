'use client';

import type { ReactNode } from 'react';

import {
    HUD_CHIP_ACTIVE_CLASS,
    HUD_CHIP_CLASS,
} from '@/components/hud/page/chip-class';
import { useRovingIndex } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

export function HudSegmented<T extends string>({
    id,
    value,
    options,
    onValueChange,
    label,
    disabled,
    classNames,
}: {
    id: string;
    value: T | null;
    options: {
        value: T;
        label: ReactNode;
        icon?: ReactNode;
        /** looks disabled, stays reachable: choosing it lets the owner say why */
        unavailable?: boolean;
    }[];
    onValueChange: (v: T) => void;
    label: string;
    disabled?: boolean;
    classNames?: { root?: string; item?: string };
}) {
    const selected = options.findIndex((o) => o.value === value);

    const roving = useRovingIndex({
        count: options.length,
        active: Math.max(selected, 0),
        loop: true,
        onMove: (i) => onValueChange(options[i].value),
    });

    return (
        <div
            id={id}
            role="radiogroup"
            aria-label={label}
            className={cn('flex flex-wrap gap-1.5', classNames?.root)}
            onKeyDown={disabled ? undefined : roving.onKeyDown}
        >
            {options.map((o, i) => (
                <button
                    key={o.value}
                    id={`${id}-${o.value}`}
                    ref={roving.itemRef(i)}
                    type="button"
                    role="radio"
                    aria-checked={i === selected}
                    tabIndex={roving.tabIndex(i)}
                    disabled={disabled}
                    aria-disabled={o.unavailable || undefined}
                    aria-label={o.icon ? String(o.label) : undefined}
                    title={o.icon ? String(o.label) : undefined}
                    onClick={() => onValueChange(o.value)}
                    className={cn(
                        HUD_CHIP_CLASS,
                        'cursor-pointer disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
                        classNames?.item,
                        i === selected && HUD_CHIP_ACTIVE_CLASS
                    )}
                >
                    {o.icon ?? o.label}
                </button>
            ))}
        </div>
    );
}

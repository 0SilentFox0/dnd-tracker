import type { ReactNode } from 'react';

import { valueSizeClass } from './badge-size';

import { cn } from '@/lib/utils';

interface BadgeFrameProps {
    value: number | string;
    label?: string;
    viewBox: string;
    path: string;
    className: string;
    shapeClassName?: string;
    valueClassName?: string;
    children?: ReactNode;
}

export function BadgeFrame({
    value,
    label,
    viewBox,
    path,
    className,
    shapeClassName,
    valueClassName,
}: BadgeFrameProps) {
    return (
        <span
            role={label ? 'img' : undefined}
            aria-label={label}
            className={cn(
                'relative inline-grid shrink-0 place-items-center',
                className
            )}
        >
            <svg
                viewBox={viewBox}
                aria-hidden
                className={cn(
                    'absolute inset-0 size-full fill-hud-field stroke-hud-line',
                    shapeClassName
                )}
                strokeWidth={1.5}
            >
                <path d={path} />
            </svg>
            <b
                className={cn(
                    'hud-num relative leading-none text-hud-ink',
                    valueSizeClass(value),
                    valueClassName
                )}
            >
                {value}
            </b>
        </span>
    );
}

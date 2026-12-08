import { valueSizeClass } from './badge-size';

import { cn } from '@/lib/utils';

interface BadgeFrameProps {
    value: number | string;
    label?: string;
    shape: { viewBox: string; path: string };
    className: string;
    shapeClassName?: string;
    valueClassName?: string;
}

export function BadgeFrame({
    value,
    label,
    shape,
    className,
    shapeClassName,
    valueClassName,
}: BadgeFrameProps) {
    return (
        <span
            role={label ? 'img' : undefined}
            aria-label={label}
            className={cn(
                'pointer-events-none relative inline-grid shrink-0 place-items-center',
                className
            )}
        >
            <svg
                viewBox={shape.viewBox}
                aria-hidden
                className={cn(
                    'absolute inset-0 size-full fill-hud-field stroke-hud-line',
                    shapeClassName
                )}
                strokeWidth={1.5}
            >
                <path d={shape.path} />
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

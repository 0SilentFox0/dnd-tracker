import { valueSizeClass } from './badge-size';

import { cn } from '@/lib/utils';

interface BadgeFrameProps {
    value: number | string;
    label?: string;
    shape: { viewBox: string; path: string; inner?: string };
    className: string;
    shapeClassName?: string;
    valueClassName?: string;
    caption?: { text: string; below?: boolean };
}

export function BadgeFrame({
    value,
    label,
    shape,
    className,
    shapeClassName,
    valueClassName,
    caption,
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
                {shape.inner && (
                    <path d={shape.inner} className="fill-none stroke-hud-accent/40" strokeWidth={1} />
                )}
            </svg>
            <span className="relative flex flex-col items-center gap-0.5">
                {caption && !caption.below && (
                    <span className="text-xs leading-none text-hud-muted">
                        {caption.text}
                    </span>
                )}
                <b
                    className={cn(
                        'hud-num leading-none text-hud-ink',
                        valueSizeClass(value),
                        valueClassName
                    )}
                >
                    {value}
                </b>
                {caption?.below && (
                    <span className="text-xs leading-none text-hud-muted">
                        {caption.text}
                    </span>
                )}
            </span>
        </span>
    );
}

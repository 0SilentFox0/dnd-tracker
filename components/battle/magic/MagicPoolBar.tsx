import { cn } from '@/lib/utils';
import { clamp } from '@/lib/utils/common/clamp';

/** A longer row of pips is unreadable */
const MAX_PIPS = 20;

export interface MagicPoolBarProps {
    current: number;
    max: number;
    name: string;
    colour: string;
    view: 'pips' | 'bar';
    /** Replaces «name: current/max» */
    caption?: string;
    className?: string;
}

export function MagicPoolBar({
    current,
    max,
    name,
    colour,
    view,
    caption = `${name}: ${current}/${max}`,
    className,
}: MagicPoolBarProps) {
    const filled = clamp(current, 0, max);

    return (
        <div
            role="meter"
            aria-label={name}
            aria-valuemin={0}
            aria-valuemax={max}
            aria-valuenow={filled}
            aria-valuetext={caption}
            className={cn('flex min-w-0 flex-col gap-1 text-xs', className)}
        >
            <span className="truncate">{caption}</span>
            {view === 'pips' && max <= MAX_PIPS ? (
                <span aria-hidden className="flex flex-wrap gap-1">
                    {Array.from({ length: max }, (_, i) => (
                        <i
                            key={i}
                            data-used={i >= filled || undefined}
                            className="block size-2 rounded-full border"
                            style={{
                                borderColor: colour,
                                background: i < filled ? colour : undefined,
                            }}
                        />
                    ))}
                </span>
            ) : (
                <span
                    aria-hidden
                    data-bar
                    className="block h-2 overflow-hidden rounded-sm border border-current/30"
                >
                    <i
                        className="block h-full"
                        style={{
                            width: `${max > 0 ? (filled / max) * 100 : 0}%`,
                            background: colour,
                        }}
                    />
                </span>
            )}
        </div>
    );
}

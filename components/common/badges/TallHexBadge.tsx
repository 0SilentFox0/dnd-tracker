import { cn } from '@/lib/utils';

const SHAPE = 'M24 2 45 14v44L24 70 3 58V14z';

const INNER = 'M24 7 40 16.5v39L24 65 8 55.5v-39z';

export function TallHexBadge({
    value,
    label,
    score,
    short,
    tone = 'neutral',
}: {
    value: string;
    label: string;
    score: number | string;
    short: string;
    tone?: 'accent' | 'neutral';
}) {
    const accent = tone === 'accent';

    return (
        <span
            role="img"
            aria-label={`${label} ${value} (${score})`}
            className="pointer-events-none relative grid aspect-2/3 w-full place-items-center"
        >
            <svg viewBox="0 0 48 72" aria-hidden className="absolute inset-0 size-full">
                <path
                    d={SHAPE}
                    strokeWidth={1.5}
                    className={cn('fill-hud-field', accent ? 'stroke-hud-accent' : 'stroke-hud-line')}
                />
                <path d={INNER} strokeWidth={1} className="fill-none stroke-hud-accent/30" />
            </svg>
            <span className="relative flex flex-col items-center gap-1 leading-none">
                <b
                    className={cn(
                        'hud-num hud-stat text-xl',
                        accent ? 'text-hud-accent-fg' : 'text-hud-ink'
                    )}
                >
                    {value}
                </b>
                <span className="text-xs text-hud-muted">{short}</span>
                <span className="hud-num hud-stat text-sm text-hud-muted">{score}</span>
            </span>
        </span>
    );
}

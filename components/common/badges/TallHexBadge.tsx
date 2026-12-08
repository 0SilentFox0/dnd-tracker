import { cn } from '@/lib/utils';

const HEX = 'M28 2 52 15v28L28 56 4 43V15z';

const HEX_INNER = 'M28 7 47 17.5v23L28 51 9 40.5v-23z';

const SHIELD = 'M9 48h38v34L28 97 9 82z';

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

    const stroke = accent ? 'stroke-hud-accent' : 'stroke-hud-line';

    return (
        <span
            role="img"
            aria-label={`${label} ${value} (${score})`}
            className="pointer-events-none relative block aspect-[56/100] w-full"
        >
            <svg viewBox="0 0 56 100" aria-hidden className="absolute inset-0 size-full">
                <path d={SHIELD} strokeWidth={1.5} className={cn('fill-hud-field', stroke)} />
                <path d={HEX} strokeWidth={1.5} className={cn('fill-hud-panel', stroke)} />
                <path d={HEX_INNER} strokeWidth={1} className="fill-none stroke-hud-accent/30" />
            </svg>
            <b
                className={cn(
                    'hud-num hud-stat absolute inset-x-0 top-[29%] -translate-y-1/2 text-center text-xl leading-none',
                    accent ? 'text-hud-accent-fg' : 'text-hud-ink'
                )}
            >
                {value}
            </b>
            <span className="absolute inset-x-0 top-[53%] flex flex-col items-center gap-0.5 leading-none">
                <span className="text-xs text-hud-muted">{short}</span>
                <span className="hud-num hud-stat text-sm text-hud-ink">{score}</span>
            </span>
        </span>
    );
}

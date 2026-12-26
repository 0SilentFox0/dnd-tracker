import { ROMAN_NUMERALS } from '@/lib/constants/spells/spells';
import { cn } from '@/lib/utils';
import type { QueueLayout } from '@/lib/utils/battle/view';

const LABEL =
    'hud-sc absolute rounded-sm bg-[color-mix(in_srgb,var(--palette-art-shadow)_72%,transparent)] px-1 text-xs text-[var(--hud-ink)]';

export function RoundDivider({
    round,
    layout: { vertical, wrap },
}: {
    round: number;
    layout: QueueLayout;
}) {
    const label = ROMAN_NUMERALS[round] ?? String(round);

    if (wrap)
        return (
            <span
                data-flip="round"
                data-round-divider=""
                aria-hidden
                className="relative my-2 h-px basis-full bg-white/20"
            >
                <span
                    className={cn(
                        LABEL,
                        'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'
                    )}
                >
                    {label}
                </span>
            </span>
        );

    return (
        <span
            data-flip="round"
            data-round-divider=""
            className={cn(
                'relative shrink-0 bg-white/30',
                vertical ? 'my-0.5 ml-3 h-px w-9' : 'mx-0.5 mb-3 h-9 w-px'
            )}
        >
            <span
                className={cn(
                    LABEL,
                    vertical
                        ? 'top-1/2 left-0 -translate-x-full -translate-y-1/2'
                        : 'top-0 left-1/2 -translate-x-1/2 -translate-y-full'
                )}
            >
                {label}
            </span>
        </span>
    );
}

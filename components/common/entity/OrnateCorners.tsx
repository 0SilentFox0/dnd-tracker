import { cn } from '@/lib/utils';

const STAR = 'M5 0 6.2 3.8 10 5 6.2 6.2 5 10 3.8 6.2 0 5 3.8 3.8z';

const CORNERS = ['top-px left-px', 'top-px right-px', 'bottom-px left-px', 'right-px bottom-px'];

export function OrnateCorners() {
    return (
        <span aria-hidden className="pointer-events-none absolute inset-1.5">
            {CORNERS.map(pos => (
                <svg
                    key={pos}
                    viewBox="0 0 10 10"
                    className={cn('absolute size-2.5 fill-hud-accent/70', pos)}
                >
                    <path d={STAR} />
                </svg>
            ))}
        </span>
    );
}

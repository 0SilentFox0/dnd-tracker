import { cn } from '@/lib/utils';

const CORNERS = [
    'top-0 left-0',
    'top-0 right-0 rotate-90',
    'right-0 bottom-0 rotate-180',
    'bottom-0 left-0 -rotate-90',
];

export function SheetFrame() {
    return (
        <span aria-hidden className="pointer-events-none absolute inset-0">
            <span className="absolute inset-1.5 rounded-lg border border-hud-line/60" />
            {CORNERS.map((pos) => (
                <svg
                    key={pos}
                    viewBox="0 0 32 32"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    className={cn(
                        'absolute size-8 text-hud-accent-fg opacity-70',
                        pos
                    )}
                >
                    <path d="M2 28V11Q2 2 11 2H28" />
                    <path d="M8 22V14Q8 8 14 8H22" opacity=".6" />
                    <circle cx="2" cy="2" r="1.4" fill="currentColor" />
                </svg>
            ))}
        </span>
    );
}

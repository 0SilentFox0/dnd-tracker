import type { ReactNode } from 'react';

const RULE = 'h-px min-w-4 flex-1 bg-hud-faint-deco/50';

const GEM = 'size-1.5 shrink-0 rotate-45 bg-hud-accent/70';

export function SectionHeading({
    children,
    aside,
}: {
    children: ReactNode;
    aside?: ReactNode;
}) {
    return (
        <div className="flex items-center gap-3">
            <span aria-hidden className={RULE} />
            <span aria-hidden className={GEM} />
            <h3 className="hud-sc text-xl text-hud-ink">{children}</h3>
            <span aria-hidden className={GEM} />
            <span aria-hidden className={RULE} />
            {aside}
        </div>
    );
}

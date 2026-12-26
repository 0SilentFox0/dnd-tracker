import type { ReactNode } from 'react';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { cn } from '@/lib/utils';

// Fixed ratio: every card in a list gets the same frame height whatever its text length.
export const LIST_PORTRAIT_CLASS = 'aspect-[3/4] min-h-0 self-start';

interface EntityPortraitProps {
    src: string | null;
    name: string;
    badge?: ReactNode;
    fallback?: ReactNode;
    arched?: boolean;
    className?: string;
}

export function EntityPortrait({
    src,
    name,
    badge,
    fallback,
    arched = false,
    className,
}: EntityPortraitProps) {
    const shape = arched ? 'rounded-t-full rounded-b-lg' : 'rounded-xl';

    return (
        <div className={cn('relative min-h-48 self-stretch', className)}>
            <div
                aria-hidden
                className={cn(
                    'pointer-events-none absolute inset-0 border border-hud-accent/50',
                    shape
                )}
            />
            <div
                className={cn(
                    'absolute inset-1.5 overflow-hidden border border-hud-accent/30 bg-hud-field',
                    arched ? 'rounded-t-full rounded-b-sm' : 'rounded-lg'
                )}
            >
                <EntityIcon
                    src={src}
                    name={name}
                    size={320}
                    fallback={fallback}
                    className="absolute inset-0 size-full rounded-none bg-transparent text-3xl"
                />
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 shadow-[inset_0_0_2rem_0.25rem_var(--color-hud-field)]"
                />
            </div>
            <span
                aria-hidden
                className="pointer-events-none absolute top-0 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-hud-accent/70"
            />
            {badge && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-1/3 justify-center">
                    {badge}
                </div>
            )}
        </div>
    );
}

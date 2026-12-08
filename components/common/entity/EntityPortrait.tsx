import type { ReactNode } from 'react';

import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { cn } from '@/lib/utils';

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
    return (
        <div
            className={cn(
                'relative min-h-48 self-stretch overflow-hidden rounded-xl border border-hud-accent/40 bg-hud-field',
                arched && 'rounded-t-full',
                className
            )}
        >
            <EntityIcon
                src={src}
                name={name}
                size={320}
                fallback={fallback}
                className="absolute inset-0 size-full rounded-none bg-transparent text-3xl"
            />
            {badge && (
                <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                    {badge}
                </div>
            )}
        </div>
    );
}

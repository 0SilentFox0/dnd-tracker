import type { ReactNode } from 'react';

import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { OrnateCorners } from '@/components/common/entity/OrnateCorners';
import { HudCard } from '@/components/hud/page';
import { cn } from '@/lib/utils';

export interface CatalogRowProps {
    icon: ReactNode;
    title: string;
    eyebrow?: string;
    description?: string;
    slots?: { details?: ReactNode; aside?: ReactNode; action?: ReactNode };
    className?: string;
    leaving?: boolean;
}

export function CatalogRow({
    icon,
    title,
    eyebrow,
    description,
    slots,
    className,
    leaving,
}: CatalogRowProps) {
    const { details, aside, action } = slots ?? {};

    return (
        <HudCard
            state={{ leaving }}
            className={cn(
                ORNATE_CARD_CLASS,
                'bg-[color-mix(in_srgb,var(--color-hud-panel)_86%,black)]',
                className
            )}
        >
            <OrnateCorners />
            {aside && (
                <div className="absolute top-3 right-3 z-10">{aside}</div>
            )}
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-5 sm:p-5">
                <div className="shrink-0">{icon}</div>
                <div className="min-w-0 space-y-1.5 pr-8 sm:pr-0">
                    {eyebrow && (
                        <p className="truncate text-sm text-hud-accent-fg">
                            {eyebrow}
                        </p>
                    )}
                    <h3 className="hud-sc truncate text-xl text-hud-ink sm:text-2xl">
                        {title}
                    </h3>
                    {description && (
                        <p className="line-clamp-2 text-sm text-hud-ink/80">
                            {description}
                        </p>
                    )}
                    {details}
                </div>
                {action && (
                    <div className="col-span-2 flex justify-end sm:col-span-1 sm:pr-10">
                        {action}
                    </div>
                )}
            </div>
        </HudCard>
    );
}

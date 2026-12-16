'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import type { useSlideFileDrop } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';

export function SlideDropZone({
    drop,
    className,
    children,
}: {
    drop: ReturnType<typeof useSlideFileDrop>;
    className?: string;
    children: ReactNode;
}) {
    const te = useTranslations('showEditor');

    return (
        <div
            {...drop.handlers}
            className={cn(
                'relative flex min-w-0 flex-col gap-4 rounded-xl border border-transparent',
                drop.over && 'border-dashed border-hud-accent',
                className
            )}
        >
            {children}
            {drop.over && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-hud-panel/80 text-sm text-hud-accent-fg">
                    {te('workspace.dropHere')}
                </div>
            )}
        </div>
    );
}

'use client';

import type { ReactNode } from 'react';

import { useElementSize } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

// The hud-frame's p-2 on both sides.
const PAD = 16;

export function CanvasFrame({
    fill = false,
    children,
}: {
    fill?: boolean;
    children: ReactNode;
}) {
    const { ref, size } = useElementSize<HTMLDivElement>();

    const width =
        fill && size.width && size.height
            ? Math.min(size.width, ((size.height - PAD) * 16) / 9 + PAD)
            : undefined;

    return (
        <div
            ref={ref}
            className={cn(
                'flex min-w-0 flex-1 justify-center',
                fill && 'h-full min-h-0'
            )}
        >
            <div
                className={cn(
                    'hud-frame self-center rounded-lg p-2 [--hud-accent:var(--hud-muted)]',
                    !width && 'w-full'
                )}
                style={width ? { width } : undefined}
            >
                <div className="show-stage relative aspect-video w-full overflow-hidden rounded-sm">
                    {children}
                </div>
            </div>
        </div>
    );
}

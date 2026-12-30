import type { CSSProperties } from 'react';

import { cn } from '@/lib/utils';

/** The visible reason; it is announced by the editor's one live region */
export function RefusalBubble({
    text,
    className,
    style,
}: {
    text: string;
    className?: string;
    style?: CSSProperties;
}) {
    return (
        <div
            aria-hidden
            data-testid="refusal"
            className={cn(
                'pointer-events-none z-50 w-max max-w-64 rounded-lg border border-hud-danger bg-hud-panel px-2 py-1 text-sm text-hud-ink shadow-lg',
                className
            )}
            style={style}
        >
            {text}
        </div>
    );
}

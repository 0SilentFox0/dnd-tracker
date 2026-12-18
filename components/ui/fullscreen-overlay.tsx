import type { MouseEventHandler, ReactNode, Ref } from 'react';

import { cn } from '@/lib/utils';

export function FullscreenOverlay({
    label,
    modal,
    onClick,
    className,
    rootRef,
    children,
}: {
    label: string;
    modal?: boolean;
    onClick?: MouseEventHandler<HTMLDivElement>;
    className?: string;
    rootRef?: Ref<HTMLDivElement>;
    children: ReactNode;
}) {
    return (
        <div
            ref={rootRef}
            tabIndex={rootRef ? -1 : undefined}
            role="dialog"
            aria-modal={modal ? 'true' : undefined}
            aria-label={label}
            onClick={onClick}
            className={cn('fixed inset-0', rootRef && 'outline-none', className)}
        >
            {children}
        </div>
    );
}

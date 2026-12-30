import type { ReactNode } from 'react';

/** Keeps the initiative track as wide as its chips, so the slot can centre it */
export function InitiativeFit({ children }: { children: ReactNode }) {
    return (
        <div className="pointer-events-auto mx-auto flex min-h-0 w-fit max-w-full flex-col">
            {children}
        </div>
    );
}

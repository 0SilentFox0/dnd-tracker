import type { ReactNode } from 'react';

export function TrackCollection({ children }: { children: ReactNode }) {
    return (
        <ol className="grid grid-cols-1 gap-4 min-[1100px]:grid-cols-2">
            {children}
        </ol>
    );
}

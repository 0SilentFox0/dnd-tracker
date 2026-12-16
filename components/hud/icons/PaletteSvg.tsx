import type { ReactNode } from 'react';

import type { GameIconProps } from './battle/game/types';

export function PaletteSvg({
    className,
    children,
}: GameIconProps & { children: ReactNode }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
        >
            {children}
        </svg>
    );
}

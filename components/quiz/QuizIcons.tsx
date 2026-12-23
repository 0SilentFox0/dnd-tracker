import type { ReactNode } from 'react';

import type { GameIconProps } from '@/components/hud/icons/battle/game/types';

const SHADE = { fill: 'var(--palette-art-shadow)', opacity: 0.4 };

function Solid({ className, children }: GameIconProps & { children: ReactNode }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            className={className}
        >
            {children}
        </svg>
    );
}

export function HeroIcon(props: GameIconProps) {
    return (
        <Solid {...props}>
            <circle cx="12" cy="6.4" r="4.4" />
            <path d="M12 11.6c-1.5 0-2.7-.5-3.6-1.1C5.5 12 4 15.3 4 19.4V21c0 .8.6 1.4 1.4 1.4h13.2c.8 0 1.4-.6 1.4-1.4v-1.6c0-4.1-1.5-7.4-4.4-8.9-.9.6-2.1 1.1-3.6 1.1z" />
            <path d="M12 2a4.4 4.4 0 0 1 0 8.8zM12 11.6c1.5 0 2.7-.5 3.6-1.1 2.9 1.5 4.4 4.8 4.4 8.9V21c0 .8-.6 1.4-1.4 1.4H12z" {...SHADE} />
        </Solid>
    );
}

export function CompassStarIcon(props: GameIconProps) {
    return (
        <Solid {...props}>
            <path d="M4.8 4.8l5.7 3.2L8 10.5zM19.2 4.8L16 10.5 13.5 8zM19.2 19.2L13.5 16l2.5-2.5zM4.8 19.2L8 13.5l2.5 2.5z" />
            <path d="M12 .8l2.3 8.9 8.9 2.3-8.9 2.3L12 23.2l-2.3-8.9L.8 12l8.9-2.3z" />
            <path d="M12 12V.8l2.3 8.9zM12 12h11.2l-8.9 2.3zM12 12v11.2l-2.3-8.9zM12 12H.8l8.9-2.3z" {...SHADE} />
        </Solid>
    );
}

export function DieIcon(props: GameIconProps) {
    return (
        <Solid {...props}>
            <path d="M12 1.4l9.2 4.7L12 10.8 2.8 6.1z" />
            <path d="M2 7.6l9.3 4.7v10.3L2 17.9zM22 7.6l-9.3 4.7v10.3l9.3-4.7z" />
            <path d="M22 7.6l-9.3 4.7v10.3l9.3-4.7z" {...SHADE} opacity={0.25} />
            <g fill="var(--palette-art-shadow)">
                <ellipse cx="12" cy="6.1" rx="1.7" ry=".9" />
                <ellipse cx="4.7" cy="11.5" rx=".9" ry="1.3" />
                <ellipse cx="6.7" cy="15.1" rx=".9" ry="1.3" />
                <ellipse cx="8.7" cy="18.7" rx=".9" ry="1.3" />
                <ellipse cx="19.3" cy="12" rx=".9" ry="1.3" />
                <ellipse cx="15.3" cy="18.2" rx=".9" ry="1.3" />
            </g>
        </Solid>
    );
}

export function CrestIcon(props: GameIconProps) {
    return (
        <Solid {...props}>
            <path d="M12 1.5l9 3v7c0 5.5-3.7 9.3-9 11-5.3-1.7-9-5.5-9-11v-7z" />
            <path d="M12 1.5l9 3v7c0 5.5-3.7 9.3-9 11z" {...SHADE} />
        </Solid>
    );
}

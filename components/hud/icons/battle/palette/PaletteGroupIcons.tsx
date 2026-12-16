import type { ReactNode } from 'react';

import type { GameIconProps } from '../game/types';

function GroupSvg({ className, children }: GameIconProps & { children: ReactNode }) {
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

export function PlaceGroupIcon({ className }: GameIconProps) {
    return (
        <GroupSvg className={className}>
            <circle cx="12" cy="12" r="6.5" />
            <circle cx="12" cy="12" r="1.9" fill="currentColor" />
            <circle cx="12" cy="12" r="3.6" strokeOpacity=".45" />
            <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
        </GroupSvg>
    );
}

export function DrawGroupIcon({ className }: GameIconProps) {
    return (
        <GroupSvg className={className}>
            <path d="M4 20l1.3-4.8L15.8 4.7l3.5 3.5L8.8 18.7z" fill="currentColor" fillOpacity=".14" />
            <path d="M4 20l1.3-4.8L15.8 4.7l3.5 3.5L8.8 18.7zM5.3 15.2l3.5 3.5M13.6 6.9l3.5 3.5" />
            <path d="M4 20l2.2-.6-1.6-1.6z" fill="currentColor" />
        </GroupSvg>
    );
}

export function EdgesGroupIcon({ className }: GameIconProps) {
    return (
        <GroupSvg className={className}>
            <path d="M3 6h18v12H3z" fill="currentColor" fillOpacity=".12" />
            <path d="M3 6h18v12H3zM3 10h18M3 14h18M9 6v4M15 6v4M6 10v4M12 10v4M18 10v4M9 14v4M15 14v4" />
        </GroupSvg>
    );
}

export function EnvironmentGroupIcon({ className }: GameIconProps) {
    return (
        <GroupSvg className={className}>
            <path d="M12 3c2.5 3.5 5 5.5 5 9.5a5 5 0 0 1-10 0c0-2 1-3.2 2-4.5.3 1.6 1 2.4 1.8 2.6C10.4 8.2 11 5.5 12 3z" fill="currentColor" fillOpacity=".14" />
            <path d="M12 3c2.5 3.5 5 5.5 5 9.5a5 5 0 0 1-10 0c0-2 1-3.2 2-4.5.3 1.6 1 2.4 1.8 2.6C10.4 8.2 11 5.5 12 3z" />
            <path d="M12 13c1 1.2 1.8 2 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-1.2.8-2 1.8-3.2z" fill="currentColor" />
        </GroupSvg>
    );
}

export function LookGroupIcon({ className }: GameIconProps) {
    return (
        <GroupSvg className={className}>
            <path d="M12 3l8 4.5v9L12 21z" fill="currentColor" fillOpacity=".16" />
            <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
            <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
        </GroupSvg>
    );
}

export function MapGroupIcon({ className }: GameIconProps) {
    return (
        <GroupSvg className={className}>
            <path d="M9 4l6 2v14l-6-2z" fill="currentColor" fillOpacity=".16" />
            <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" />
            <path d="M9 4v14M15 6v14" />
            <path d="M5.5 10.5L7 12M7 10.5 5.5 12" strokeWidth="1.1" />
        </GroupSvg>
    );
}

export function ModeGroupIcon({ className }: GameIconProps) {
    return (
        <GroupSvg className={className}>
            <path d="M4 4h8v8H4z" fill="currentColor" fillOpacity=".14" />
            <path d="M4 4h8v8H4zM6.5 6.5h3v3h-3z" />
            <circle cx="16.5" cy="7.5" r="3.5" />
            <path d="M12 20l-4.5-7.5h9z" fill="currentColor" fillOpacity=".14" />
            <path d="M12 20l-4.5-7.5h9z" />
        </GroupSvg>
    );
}

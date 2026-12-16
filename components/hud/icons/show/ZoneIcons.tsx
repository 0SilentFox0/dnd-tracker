import type { GameIconProps } from '../battle/game/types';
import { PaletteSvg as Svg } from '../PaletteSvg';

export function ZoneEffectToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M5 10a4 4 0 0 1 3.5-4 5 5 0 0 1 9.4 1.2A3.6 3.6 0 0 1 17.5 14H7a2 2 0 0 1-2-2z" fill="currentColor" fillOpacity=".12" />
            <path d="M5 10a4 4 0 0 1 3.5-4 5 5 0 0 1 9.4 1.2A3.6 3.6 0 0 1 17.5 14H7a2 2 0 0 1-2-2z" />
            <path d="M9 17l-1 3M13 17l-1 3M17 17l-1 3" />
        </Svg>
    );
}

export function ZoneRevealToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" fill="currentColor" fillOpacity=".12" />
            <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
            <circle cx="12" cy="12" r="2.6" fill="currentColor" fillOpacity=".3" />
            <circle cx="12" cy="12" r="2.6" />
        </Svg>
    );
}

export function ZoneRectIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M4 6h16v12H4z" fill="currentColor" fillOpacity=".12" strokeDasharray="3 2.4" />
            <path d="M4 6h16v12H4z" strokeDasharray="3 2.4" />
        </Svg>
    );
}

export function ZoneEllipseIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <ellipse cx="12" cy="12" rx="9" ry="6.5" fill="currentColor" fillOpacity=".12" />
            <ellipse cx="12" cy="12" rx="9" ry="6.5" strokeDasharray="3 2.4" />
        </Svg>
    );
}

export function ZonePolyIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M5 8l8-4 6 6-3 9-9 1z" fill="currentColor" fillOpacity=".12" />
            <path d="M5 8l8-4 6 6-3 9-9 1z" strokeDasharray="3 2.4" />
            <circle cx="5" cy="8" r="1.3" fill="currentColor" />
        </Svg>
    );
}

export function AnimateIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M6 4l13 8-13 8z" fill="currentColor" fillOpacity=".14" />
            <path d="M6 4l13 8-13 8z" />
        </Svg>
    );
}

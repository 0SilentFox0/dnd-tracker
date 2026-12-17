import type { GameIconProps } from '../battle/game/types';
import { PaletteSvg as Svg } from '../PaletteSvg';

export function RevealLayerIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path
                d="M5 11l3-3M6 14l4-4M8 17l7-7M12 17.5l6-6M17 16l3-3"
                strokeWidth={1}
                strokeOpacity=".55"
            />
            <ellipse cx="12" cy="12" rx="9" ry="6.5" strokeDasharray="3 2.4" />
        </Svg>
    );
}

export function RevealCoveredIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M4 4h16" />
            <path d="M5 4v13c2-1.2 3.5-1.2 5 0s3.5 1.2 5 0 3-1.2 4 0V4" fill="currentColor" fillOpacity=".18" />
            <path d="M5 4v13c2-1.2 3.5-1.2 5 0s3.5 1.2 5 0 3-1.2 4 0V4" />
        </Svg>
    );
}

export function RevealOpenIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M4 4h16" />
            <path d="M5 4v4c2-1 3.5-1 5 0s3.5 1 5 0 3-1 4 0V4" fill="currentColor" fillOpacity=".18" />
            <path d="M5 4v4c2-1 3.5-1 5 0s3.5 1 5 0 3-1 4 0V4" />
            <path d="M12 11v7M9.5 15.5L12 18l2.5-2.5" strokeOpacity=".7" />
        </Svg>
    );
}

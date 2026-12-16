import type { GameIconProps } from '../battle/game/types';
import { PaletteSvg as Svg } from '../PaletteSvg';

export function LaserIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <circle cx="12" cy="12" r="3.2" fill="currentColor" fillOpacity=".14" />
            <circle cx="12" cy="12" r="3.2" />
            <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3" />
        </Svg>
    );
}

export function MarkerIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M15.5 4.5l4 4L10 18l-5 1 1-5z" fill="currentColor" fillOpacity=".12" />
            <path d="M15.5 4.5l4 4L10 18l-5 1 1-5zM13 7l4 4" />
        </Svg>
    );
}

export function InkClearIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M5 16l8-9 6 5-6 7H8z" fill="currentColor" fillOpacity=".12" />
            <path d="M5 16l8-9 6 5-6 7H8zM10 12l5 4M12 19h8" />
        </Svg>
    );
}

export function StrikeIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M13.5 3L6 13h5l-1 8 8-11h-5z" fill="currentColor" fillOpacity=".14" />
            <path d="M13.5 3L6 13h5l-1 8 8-11h-5z" />
        </Svg>
    );
}

export function LayerShownIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
            <circle cx="12" cy="12" r="2.6" fill="currentColor" fillOpacity=".14" />
        </Svg>
    );
}

export function LayerHiddenIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
            <path d="M5 19L19 5" />
        </Svg>
    );
}

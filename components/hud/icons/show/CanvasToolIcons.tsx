import type { GameIconProps } from '../battle/game/types';
import { PaletteSvg as Svg } from '../PaletteSvg';

export function SelectToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M6 3l12 8.5-5.3 1.2 3 5.6-2.6 1.4-3-5.6L6 17.5z" fill="currentColor" fillOpacity=".14" />
            <path d="M6 3l12 8.5-5.3 1.2 3 5.6-2.6 1.4-3-5.6L6 17.5z" />
        </Svg>
    );
}

export function PenToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M12 3l5 6.5-3.2 7.5h-3.6L7 9.5z" fill="currentColor" fillOpacity=".14" />
            <path d="M12 3l5 6.5-3.2 7.5h-3.6L7 9.5zM12 3v9.5M10.2 17h3.6l.7 3.5h-5z" />
            <circle cx="12" cy="12.5" r="1.1" fill="currentColor" />
        </Svg>
    );
}

export function LineToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M5 19L19 5" />
            <circle cx="5" cy="19" r="1.6" fill="currentColor" fillOpacity=".3" />
            <circle cx="19" cy="5" r="1.6" fill="currentColor" fillOpacity=".3" />
        </Svg>
    );
}

export function ArrowToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M5 19L18 6" />
            <path d="M10 6h8v8z" fill="currentColor" fillOpacity=".14" />
            <path d="M10 6h8v8" />
        </Svg>
    );
}

export function RectToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M4 6h16v12H4z" fill="currentColor" fillOpacity=".12" />
            <path d="M4 6h16v12H4z" />
        </Svg>
    );
}

export function EllipseToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <ellipse cx="12" cy="12" rx="9" ry="6.5" fill="currentColor" fillOpacity=".12" />
            <ellipse cx="12" cy="12" rx="9" ry="6.5" />
        </Svg>
    );
}

export function TextToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M5 5h14v3.5H5z" fill="currentColor" fillOpacity=".12" strokeWidth="0" />
            <path d="M5 8.5V5h14v3.5M12 5v14M9 19h6" />
        </Svg>
    );
}

export function EraserToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M9.5 18.5L4.8 13.8a1.6 1.6 0 0 1 0-2.3l6.4-6.4a1.6 1.6 0 0 1 2.3 0l5.7 5.7a1.6 1.6 0 0 1 0 2.3L13.5 18.5z" fill="currentColor" fillOpacity=".14" />
            <path d="M9.5 18.5L4.8 13.8a1.6 1.6 0 0 1 0-2.3l6.4-6.4a1.6 1.6 0 0 1 2.3 0l5.7 5.7a1.6 1.6 0 0 1 0 2.3L13.5 18.5zM7.6 9.4l7 7" />
            <path d="M3 21h4M10 21h1.5M14 21h7" strokeDasharray="2 2.2" strokeOpacity=".6" />
        </Svg>
    );
}

export function OverlayToolIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M3.5 5h13v11h-13z" fill="currentColor" fillOpacity=".12" />
            <path d="M3.5 5h13v11h-13zM3.5 13l3.5-3.5 3 3 2-2 4 4" />
            <circle cx="13" cy="8.2" r="1.1" fill="currentColor" />
            <path d="M19 14v7M15.5 17.5h7" />
        </Svg>
    );
}

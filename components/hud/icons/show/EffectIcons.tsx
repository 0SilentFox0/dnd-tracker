import type { GameIconProps } from '../battle/game/types';
import type { PaletteIcon } from '../battle/palette';
import { PaletteSvg as Svg } from '../PaletteSvg';

type EffectKind =
    | 'fog'
    | 'rain'
    | 'snow'
    | 'embers'
    | 'smoke'
    | 'darkness'
    | 'lightning';

export function FogEffectIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M4 8h12M8 12h12M4 16h10M12 20h8" />
            <rect x="4" y="8" width="12" height="8" rx="4" fill="currentColor" fillOpacity=".12" stroke="none" />
        </Svg>
    );
}

export function RainEffectIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M6 10a4 4 0 0 1 3.5-4 5 5 0 0 1 9 1.5A3.2 3.2 0 0 1 18 14H7a2 2 0 0 1-1-4z" fill="currentColor" fillOpacity=".12" />
            <path d="M6 10a4 4 0 0 1 3.5-4 5 5 0 0 1 9 1.5A3.2 3.2 0 0 1 18 14H7a2 2 0 0 1-1-4z" />
            <path d="M9 17l-1 3M13 17l-1 3M17 17l-1 3" />
        </Svg>
    );
}

export function SnowEffectIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M12 4v16M5 8l14 8M19 8L5 16" />
            <circle cx="12" cy="12" r="2" fill="currentColor" fillOpacity=".14" />
        </Svg>
    );
}

export function EmbersEffectIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" fill="currentColor" fillOpacity=".14" />
            <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" />
        </Svg>
    );
}

export function SmokeEffectIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M9 20c-3-2 0-4-2-6s1-4 3-5-1-3 1-5M15 20c-3-2 0-4-2-6s1-4 3-5-1-3 1-5" />
        </Svg>
    );
}

export function DarknessEffectIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5z" fill="currentColor" fillOpacity=".14" />
            <path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5z" />
        </Svg>
    );
}

export function LightningEffectIcon({ className }: GameIconProps) {
    return (
        <Svg className={className}>
            <path d="M13 3L6 13h5l-1 8 8-11h-5z" fill="currentColor" fillOpacity=".14" />
            <path d="M13 3L6 13h5l-1 8 8-11h-5z" />
        </Svg>
    );
}

export const EFFECT_ICONS: Record<EffectKind, PaletteIcon> = {
    fog: FogEffectIcon,
    rain: RainEffectIcon,
    snow: SnowEffectIcon,
    embers: EmbersEffectIcon,
    smoke: SmokeEffectIcon,
    darkness: DarknessEffectIcon,
    lightning: LightningEffectIcon,
};

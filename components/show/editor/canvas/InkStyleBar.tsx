'use client';

import { useTranslations } from 'next-intl';

import '@/components/show/face/show-stage.css';
import { HudToolbar } from '@/components/hud';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { PaletteSvg } from '@/components/hud/icons/PaletteSvg';
import {
    InkWidthLIcon,
    InkWidthMIcon,
    InkWidthSIcon,
} from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { INK_COLORS, INK_WIDTHS } from '@/lib/constants/show';
import type { CanvasTools } from '@/lib/hooks/show';
import type { InkColor, InkWidth } from '@/types/show-layers';

const swatch = (color: InkColor): PaletteIcon =>
    function Swatch({ className }: GameIconProps) {
        return (
            <span className="show-ink-scope inline-flex">
                <PaletteSvg className={className}>
                    <circle
                        cx="12"
                        cy="12"
                        r="7"
                        fill={`var(--ink-${color})`}
                    />
                </PaletteSvg>
            </span>
        );
    };

const SWATCHES = Object.fromEntries(
    INK_COLORS.map((c) => [c, swatch(c)])
) as Record<InkColor, PaletteIcon>;

const WIDTH_ICONS: Record<InkWidth, PaletteIcon> = {
    s: InkWidthSIcon,
    m: InkWidthMIcon,
    l: InkWidthLIcon,
};

export function InkStyleBar({ tools }: { tools: CanvasTools }) {
    const te = useTranslations('showEditor');

    const { style, setStyle } = tools;

    return (
        <HudToolbar
            label={te('ink.label')}
            className="grid w-fit grid-cols-2 [--hud-cell:40px]"
        >
            {INK_COLORS.map((c) => (
                <HudToolTile
                    key={c}
                    compact
                    icon={SWATCHES[c]}
                    label={{
                        name: te(`ink.colors.${c}.name`),
                        hint: te(`ink.colors.${c}.hint`),
                    }}
                    state={{ active: style.color === c }}
                    onClick={() => setStyle({ color: c })}
                />
            ))}
            {INK_WIDTHS.map((w) => (
                <HudToolTile
                    key={w}
                    compact
                    icon={WIDTH_ICONS[w]}
                    label={{
                        name: te(`ink.widths.${w}.name`),
                        hint: te(`ink.widths.${w}.hint`),
                    }}
                    state={{ active: style.width === w }}
                    onClick={() => setStyle({ width: w })}
                />
            ))}
        </HudToolbar>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import '@/components/show/face/show-stage.css';
import { HudToolbar } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import {
    InkWidthLIcon,
    InkWidthMIcon,
    InkWidthSIcon,
} from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { INK_SWATCHES } from '@/components/show/face/ink-swatches';
import { INK_COLORS, INK_WIDTHS } from '@/lib/constants/show';
import type { CanvasTools } from '@/lib/hooks/show';
import type { InkColor, InkWidth } from '@/types/show-layers';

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
                    icon={INK_SWATCHES[c]}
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

'use client';

import { useTranslations } from 'next-intl';

import { TOOL_GROUP } from './CanvasToolPalette';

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
import { INK_COLORS, INK_WIDTHS } from '@/lib/constants/media/show';
import type { CanvasTools } from '@/lib/hooks/show';
import type { InkWidth } from '@/types/media/show-layers';

const WIDTH_ICONS: Record<InkWidth, PaletteIcon> = {
    s: InkWidthSIcon,
    m: InkWidthMIcon,
    l: InkWidthLIcon,
};

export function InkStyleBar({ tools }: { tools: CanvasTools }) {
    const te = useTranslations('showEditor');

    const { style, setStyle } = tools;

    return (
        <HudToolbar label={te('ink.label')} framed orientation="vertical">
            <div className={TOOL_GROUP}>
                {INK_COLORS.map((c) => (
                    <HudToolTile
                        key={c}
                        variant="compact"
                        icon={INK_SWATCHES[c]}
                        label={{
                            name: te(`ink.colors.${c}.name`),
                            hint: te(`ink.colors.${c}.hint`),
                        }}
                        state={{ active: style.color === c }}
                        onClick={() => setStyle({ color: c })}
                    />
                ))}
            </div>
            <div className={TOOL_GROUP}>
                {INK_WIDTHS.map((w) => (
                    <HudToolTile
                        key={w}
                        variant="compact"
                        icon={WIDTH_ICONS[w]}
                        label={{
                            name: te(`ink.widths.${w}.name`),
                            hint: te(`ink.widths.${w}.hint`),
                        }}
                        state={{ active: style.width === w }}
                        onClick={() => setStyle({ width: w })}
                    />
                ))}
            </div>
        </HudToolbar>
    );
}

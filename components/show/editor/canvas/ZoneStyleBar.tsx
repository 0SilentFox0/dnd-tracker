'use client';

import { useTranslations } from 'next-intl';

import { TOOL_GROUP } from './CanvasToolPalette';

import { HudToolbar } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import {
    ZoneEllipseIcon,
    ZonePolyIcon,
    ZoneRectIcon,
} from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { ZONE_SHAPES } from '@/lib/constants/media/show';
import type { ZoneTools } from '@/lib/hooks/show';
import { hotkeyLabel, ZONE_SHAPE_KEYS } from '@/lib/utils/show/layers/tools';
import type { ZoneShape } from '@/types/media/show-layers';

const SHAPE_ICONS: Record<ZoneShape, PaletteIcon> = {
    rect: ZoneRectIcon,
    ellipse: ZoneEllipseIcon,
    poly: ZonePolyIcon,
};

export function ZoneStyleBar({ zones }: { zones: ZoneTools }) {
    const te = useTranslations('showEditor');

    return (
        <HudToolbar label={te('zones.label')} framed orientation="vertical">
            <div className={TOOL_GROUP}>
                {ZONE_SHAPES.map((s) => (
                    <HudToolTile
                        key={s}
                        variant="compact"
                        icon={SHAPE_ICONS[s]}
                        label={{
                            name: te(`zones.${s}.name`),
                            hint: te(`zones.${s}.hint`),
                            hotkey: hotkeyLabel(ZONE_SHAPE_KEYS[s]),
                        }}
                        state={{ active: zones.shape === s }}
                        onClick={() => zones.setShape(s)}
                    />
                ))}
            </div>
        </HudToolbar>
    );
}

import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import {
    EFFECT_ICONS,
    OverlayToolIcon,
    PenToolIcon,
    ZoneRevealToolIcon,
} from '@/components/hud/icons/show';
import type { SlideLayer } from '@/types/show-layers';

export function layerIcon(layer: SlideLayer): PaletteIcon {
    switch (layer.type) {
        case 'effect':
            return EFFECT_ICONS[layer.kind];
        case 'reveal':
            return ZoneRevealToolIcon;
        case 'drawing':
            return PenToolIcon;
        case 'image':
            return OverlayToolIcon;
    }
}

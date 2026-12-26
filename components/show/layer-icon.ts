import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import {
    EFFECT_ICONS,
    OverlayToolIcon,
    PenToolIcon,
    RevealLayerIcon,
} from '@/components/hud/icons/show';
import type { SlideLayer } from '@/types/media/show-layers';

export function layerIcon(layer: SlideLayer): PaletteIcon {
    switch (layer.type) {
        case 'effect':
            return EFFECT_ICONS[layer.kind];
        case 'reveal':
            return RevealLayerIcon;
        case 'drawing':
            return PenToolIcon;
        case 'image':
            return OverlayToolIcon;
    }
}

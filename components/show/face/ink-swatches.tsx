import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { PaletteSvg } from '@/components/hud/icons/PaletteSvg';
import { INK_COLORS } from '@/lib/constants/show';
import type { InkColor } from '@/types/show-layers';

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

export const INK_SWATCHES = Object.fromEntries(
    INK_COLORS.map((c) => [c, swatch(c)])
) as Record<InkColor, PaletteIcon>;

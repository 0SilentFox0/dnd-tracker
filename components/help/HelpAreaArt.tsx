import { ArtBackdrop } from '@/components/hud/ArtCard';
import { HELP_AREA_LOOK } from '@/lib/constants/platform/help-areas';
import type { HelpArea } from '@/lib/onboarding/types';

export function HelpAreaArt({
    area,
    sizes,
    className,
}: {
    area: HelpArea;
    sizes: string;
    className?: string;
}) {
    const { accent, art } = HELP_AREA_LOOK[area];

    return (
        <ArtBackdrop
            data-slot="help-area-art"
            accent={accent}
            image={
                art ? { src: `/help-art/${area}.webp`, sizes } : undefined
            }
            className={className}
        />
    );
}

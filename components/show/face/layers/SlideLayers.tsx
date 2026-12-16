import { DrawingSvg } from './DrawingSvg';
import { OverlayImage } from './OverlayImage';

import { bucketOf } from '@/lib/utils/show/layers/draft-layers';
import type { SlideLayer } from '@/types/show-layers';

export function SlideLayers({
    layers,
    aspect,
    motion,
}: {
    layers: SlideLayer[];
    aspect: number;
    motion: { appear: boolean };
}) {
    const sorted = layers
        .map((l, i) => ({ l, i }))
        .sort((a, b) => bucketOf(a.l) - bucketOf(b.l) || a.i - b.i)
        .map((x) => x.l);

    const images = sorted.filter((l) => l.type === 'image');

    const drawings = sorted.filter((l) => l.type === 'drawing');

    return (
        <>
            {images.map((l) => (
                <OverlayImage key={l.id} layer={l} appear={motion.appear} />
            ))}
            {drawings.length > 0 && (
                <DrawingSvg layers={drawings} aspect={aspect} />
            )}
        </>
    );
}

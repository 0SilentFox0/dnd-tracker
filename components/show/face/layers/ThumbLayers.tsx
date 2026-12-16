'use client';

import { ImageRectFrame } from './ImageRectFrame';
import { SlideLayers } from './SlideLayers';

import { useElementSize } from '@/lib/hooks/common';
import { imageRect, type Size } from '@/lib/utils/show/layers/geometry';
import { publicSlideFace } from '@/lib/utils/show/layers/visibility';
import type { Slide } from '@/types/show';

const STATIC = { appear: false, fx: 'static', density: 0, editing: false } as const;

export function ThumbLayers({
    slide,
    fit,
    natural,
}: {
    slide: Slide;
    fit: 'contain' | 'cover';
    natural: Size | null;
}) {
    const { ref, size } = useElementSize<HTMLDivElement>();

    const rect = natural ? imageRect(size, natural, fit, slide.focus) : null;

    return (
        <div ref={ref} className="pointer-events-none absolute inset-0">
            {rect && natural && (
                <ImageRectFrame rect={rect}>
                    <SlideLayers
                        layers={publicSlideFace(slide).layers ?? []}
                        aspect={natural.width / natural.height}
                        motion={STATIC}
                    />
                </ImageRectFrame>
            )}
        </div>
    );
}

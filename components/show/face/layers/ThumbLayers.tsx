'use client';

import { ImageRectFrame } from './ImageRectFrame';
import { SlideLayers } from './SlideLayers';

import '../show-stage.css';
import { useElementSize } from '@/lib/hooks/common';
import { imageRect, type Size } from '@/lib/utils/show/layers/geometry';
import { publicSlideFace } from '@/lib/utils/show/layers/visibility';
import type { Slide } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

const STATIC = { appear: false, fx: 'static', density: 0, editing: false } as const;

export function ThumbLayers({
    layers,
    focus,
    fit,
    natural,
    resolved = false,
}: {
    layers: SlideLayer[];
    resolved?: boolean;
    focus?: Slide['focus'];
    fit: 'contain' | 'cover';
    natural: Size | null;
}) {
    const { ref, size } = useElementSize<HTMLDivElement>();

    const rect = natural ? imageRect(size, natural, fit, focus) : null;

    return (
        <div ref={ref} className="show-ink-scope pointer-events-none absolute inset-0">
            {rect && natural && (
                <ImageRectFrame rect={rect}>
                    <SlideLayers
                        layers={
                            resolved
                                ? layers
                                : (publicSlideFace({ layers }).layers ?? [])
                        }
                        aspect={natural.width / natural.height}
                        motion={STATIC}
                    />
                </ImageRectFrame>
            )}
        </div>
    );
}

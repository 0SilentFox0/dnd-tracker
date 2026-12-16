import type { Slide } from '@/types/show';
import type { SlideLayer } from '@/types/show-layers';

export const layerVisible = (
    l: Pick<SlideLayer, 'id' | 'start'>,
    flipped: readonly string[] = []
) => (l.start === 'auto') !== flipped.includes(l.id);

// DM-only data (name, content ref) never reaches the public face
const publicLayer = (layer: SlideLayer): SlideLayer => {
    const { name: _name, ...rest } = layer;

    return rest.type === 'image' && rest.src.kind === 'content'
        ? { ...rest, src: { kind: 'upload', url: rest.src.url } }
        : rest;
};

export function publicSlideFace(
    slide: Slide,
    flipped: readonly string[] = []
): Slide {
    if (!slide.layers) return slide;

    const { layers, ...rest } = slide;

    const visible = layers
        .filter((l) => layerVisible(l, flipped))
        .map(publicLayer);

    return visible.length ? { ...rest, layers: visible } : rest;
}

import type { SlideLayer } from '@/types/media/show-layers';

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

const token = (prefix: string) => {
    const bytes = crypto.getRandomValues(new Uint8Array(10));

    return prefix + Array.from(bytes, (b) => ALPHABET[b % 36]).join('');
};

export const newLayerId = () => token('l');

export const newShapeId = () => token('s');

export function reidLayers(
    layers: SlideLayer[] | undefined
): SlideLayer[] | undefined {
    return layers?.map((layer) => ({
        ...layer,
        id: newLayerId(),
        ...(layer.type === 'drawing' && {
            shapes: layer.shapes.map((s) => ({ ...s, id: newShapeId() })),
        }),
    }));
}

export const newStrokeId = () => token('k');

import { SETTLEMENT_TEXTURE_FILES } from '@/lib/constants/terrain/settlement';
import { buildSettlementTextures, type SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import { loadImage } from '@/lib/utils/common/image-decode';

let cached: Promise<SettlementTextures> | null = null;

const make = (w: number, h: number): HTMLCanvasElement => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

/** Roof/biome textures for the editor's ghost and swatches (the render pass owns its own copy); retried after a failure. */
export function loadSettlementTextures(): Promise<SettlementTextures> {
    cached ??= (async () => {
        const images = new Map<string, CanvasImageSource>();

        await Promise.all(
            Object.entries(SETTLEMENT_TEXTURE_FILES).map(async ([key, file]) => {
                try {
                    images.set(key, (await loadImage(file)) as CanvasImageSource);
                } catch {
                    // a missing texture keeps the flat fallback
                }
            })
        );

        return buildSettlementTextures(images, make(1, 1).getContext('2d')!, make);
    })().catch((err) => {
        cached = null;

        throw err;
    });

    return cached;
}

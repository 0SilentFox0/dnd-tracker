import { SETTLEMENT_TEXTURE_FILES } from '@/lib/constants/terrain/settlement';
import { createCanvas } from '@/lib/utils/canvas/create-canvas';
import { buildSettlementTextures, type SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import { loadImage } from '@/lib/utils/common/browser/image-decode';

let cached: Promise<SettlementTextures> | null = null;

/** Roof/biome textures of their own, for one use. */
export async function readSettlementTextures(): Promise<SettlementTextures> {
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

    return buildSettlementTextures(images, createCanvas(1, 1).getContext('2d')!, createCanvas);
}

/** Kept for the editor's ghost and swatches (the render pass owns its own copy); retried after a failure. */
export function loadSettlementTextures(): Promise<SettlementTextures> {
    cached ??= readSettlementTextures().catch((err) => {
        cached = null;

        throw err;
    });

    return cached;
}

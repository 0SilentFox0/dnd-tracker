import { cachedSettlementPreviews, keepSettlementPreviews, renderSettlementPreviews, SETTLEMENT_PREVIEW_SPECS } from '@/lib/utils/canvas/terrain/settlement/preview/style-preview';
import { cachedSettlementSwatches, keepSettlementSwatches, renderSettlementSwatchesChunked, type SettlementSwatchId } from '@/lib/utils/canvas/terrain/settlement/preview/swatches';
import { loadSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/preview/texture-load';
import { drawnOffPage } from '@/lib/workers/picture-client';
import type { StampLook, TerrainStyle } from '@/types/maps/terrain';

type Swatches = Map<SettlementSwatchId, string>;

const running = new Map<string, Promise<Swatches | null>>();

/** One drawing for all the panels that ask at the same time. */
function swatchesOffPage(style: TerrainStyle, look: StampLook): Promise<Swatches | null> {
    const key = `${style}:${look}`;

    const job = running.get(key) ?? drawnOffPage('swatches', { style, look }).finally(() => running.delete(key));

    running.set(key, job);

    return job;
}

/** Thumbnails of the palette, once per style and look; the page draws them in idle time where a worker cannot. Null = `signal` was aborted. */
export async function loadSettlementSwatches(style: TerrainStyle, look: StampLook, signal: AbortSignal): Promise<Swatches | null> {
    const kept = cachedSettlementSwatches(style, look);

    if (kept.size > 0) return kept;

    const made = await swatchesOffPage(style, look);

    if (made) return keepSettlementSwatches(style, look, made);

    const tex = await loadSettlementTextures();

    if (signal.aborted) return null;

    return new Promise((resolve) => {
        const cancel = renderSettlementSwatchesChunked(style, tex, look, resolve);

        signal.addEventListener('abort', () => {
            cancel();
            resolve(null);
        });
    });
}

/** Pictures of the style cards, drawn once. */
export async function loadSettlementPreviews(): Promise<Map<string, string>> {
    const kept = cachedSettlementPreviews();

    if (kept.size === SETTLEMENT_PREVIEW_SPECS.length) return kept;

    const made = await drawnOffPage('cards', {});

    return made ? keepSettlementPreviews(made) : renderSettlementPreviews(await loadSettlementTextures());
}

import { SETTLEMENT_PREVIEW_SPECS, settlementPreviewKey, settlementPreviewScene, STYLE_CARD } from '@/lib/utils/canvas/terrain/settlement/preview/style-preview';
import { paintThumb, SETTLEMENT_SWATCH_IDS, type SettlementSwatchId, SWATCH, swatchScene, type ThumbCtx, type ThumbSize } from '@/lib/utils/canvas/terrain/settlement/preview/swatches';
import { readSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/preview/texture-load';
import { toBase64 } from '@/lib/utils/common/base64';
import type { StampLook, TerrainStyle } from '@/types/maps/terrain';

async function urlOf({ px, type }: ThumbSize, paint: (c: ThumbCtx) => void): Promise<string> {
    const canvas = new OffscreenCanvas(px.w, px.h);

    const c = canvas.getContext('2d');

    if (!c) throw new Error('no 2d context');

    paint(c);

    const blob = await canvas.convertToBlob({ type });

    return `data:${blob.type};base64,${toBase64(new Uint8Array(await blob.arrayBuffer()))}`;
}

/** The thumbnails a worker can draw; one that fails is left out and keeps the flat colour. */
async function urlsOf<K extends string>(size: ThumbSize, thumbs: readonly (readonly [K, (c: ThumbCtx) => void])[]): Promise<Map<K, string>> {
    const urls = new Map<K, string>();

    for (const [key, paint] of thumbs) {
        const url = await urlOf(size, paint).catch(() => null);

        if (url) urls.set(key, url);
    }

    return urls;
}

export async function drawSwatches(style: TerrainStyle, look: StampLook): Promise<Map<SettlementSwatchId, string>> {
    const tex = await readSettlementTextures();

    return urlsOf(
        SWATCH,
        SETTLEMENT_SWATCH_IDS.map((id) => [id, (c) => paintThumb(c, swatchScene(id), { style, look, tex, px: SWATCH.px })])
    );
}

export async function drawStyleCards(): Promise<Map<string, string>> {
    const tex = await readSettlementTextures();

    const scene = settlementPreviewScene();

    return urlsOf(
        STYLE_CARD,
        SETTLEMENT_PREVIEW_SPECS.map(({ style, look }) => [settlementPreviewKey(style, look), (c) => paintThumb(c, scene, { style, look, tex, px: STYLE_CARD.px })])
    );
}

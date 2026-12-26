import { discardUploads } from './discard-uploads';

import { uploadTerrainMask } from '@/lib/api/terrain';
import { encodeMaskPng, maskKey } from '@/lib/utils/canvas/terrain/bake/png';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainOwnerRef } from '@/types/maps/terrain';

/** Mask files sent in one editor session. */
export function createMaskUploads() {
    /** Url by the key of the pixels: what need not be sent again. */
    const sent = new Map<string, string>();

    /** Battle uploads that no stored scene holds yet. */
    const unsaved = new Set<string>();

    const forget = (gone: (url: string) => boolean) => {
        for (const [key, url] of sent) if (gone(url)) sent.delete(key);
    };

    return {
        forget,
        async urlOf(ref: TerrainOwnerRef, masks: MaskSet, index: number): Promise<string> {
            const data = masks.data[index].slice();

            const key = await maskKey(data);

            const known = sent.get(key);

            if (known) return known;

            const url = await uploadTerrainMask(ref, await encodeMaskPng(data, masks.w, masks.h));

            sent.set(key, url);

            if (ref.kind === 'battle') unsaved.add(url);

            return url;
        },
        /** Deletes the files that no stored scene holds, except the ones just stored. */
        dropUnsaved(campaignId: string, stored: readonly string[] = []) {
            const dropped = [...unsaved].filter((url) => !stored.includes(url));

            unsaved.clear();
            forget((url) => dropped.includes(url));
            void discardUploads(campaignId, dropped);
        },
    };
}

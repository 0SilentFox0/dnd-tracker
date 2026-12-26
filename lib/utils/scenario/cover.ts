import { isSupabaseStorageUrl } from '@/lib/utils/common/image-url';
import type { ScenarioContent } from '@/types/campaign/scenario';

export const DEFAULT_SCENE_BANNER = '/scenario/default-banner.webp';
export const DEFAULT_SCENE_THUMB = '/scenario/default-thumb.webp';
export const DEFAULT_BANNER_POSITION = '62% 42%';

/** Local art goes through the optimizer, foreign hosts do not. */
export const coverUnoptimized = (src: string) =>
    !src.startsWith('/') && !isSupabaseStorageUrl(src);

export type SceneCover =
    | { kind: 'cover' | 'slide'; deckId: string; slideId: string }
    | { kind: 'url'; url: string }
    | { kind: 'default' };

export function sceneCover(content: ScenarioContent): SceneCover {
    const { cover } = content;

    if (cover) {
        return 'url' in cover
            ? { kind: 'url', url: cover.url }
            : { kind: 'cover', ...cover };
    }

    for (const section of content.sections) {
        for (const row of section.rows) {
            if (row.slide) return { kind: 'slide', ...row.slide };
        }
    }

    return { kind: 'default' };
}

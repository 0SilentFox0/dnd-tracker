// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/common/image-url', () => ({
    toMediaUrl: (u: string) => u.replace('supabase.co', 'cdn.example'),
}));

import { createImageCache } from '../images';

const srcs: string[] = [];

afterEach(() => vi.unstubAllGlobals());

describe('createImageCache via the media CDN', () => {
    it('loads the CDN url but keys the cache on the canonical url', () => {
        class FakeImage {
            onload: (() => void) | null = null;
            onerror: (() => void) | null = null;
            crossOrigin = '';
            set src(v: string) {
                srcs.push(v);
                this.onload?.();
            }
        }

        vi.stubGlobal('Image', FakeImage);

        const cache = createImageCache(vi.fn());

        cache.preload('https://p.supabase.co/a.webp');
        expect(srcs).toEqual(['https://p.cdn.example/a.webp']);
        expect(cache.get('https://p.supabase.co/a.webp')).not.toBeNull();
        expect(cache.get('https://p.cdn.example/a.webp')).toBeNull();
    });
});

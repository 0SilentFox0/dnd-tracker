import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    isBundledStaticAsset,
    isHostedOnProjectStorage,
    isHttpUrl,
    isImageLink,
    isImageSrc,
    isSharedAssetUrl,
    isSupabaseStorageUrl,
    normalizeImageUrl,
    sharedAssetPath,
    templateAssetPath,
    toMediaUrl,
} from '../image-url';

describe('normalizeImageUrl', () => {
    it('повертає той самий URL для не-wikia', () => {
        const url = 'https://example.com/image.png';

        expect(normalizeImageUrl(url)).toBe(url);
    });

    it('нормалізує wikia URL: додає revision/latest та path-prefix', () => {
        const url =
            'https://static.wikia.nocookie.net/dnd/images/1/1a/Icon.png';

        const result = normalizeImageUrl(url);

        expect(result).toContain('/revision/latest');
        expect(result).toContain('path-prefix');
    });

    it('залишає URL без змін якщо вже є revision/latest і path-prefix', () => {
        const url =
            'https://static.wikia.nocookie.net/dnd/images/1/1a/Icon.png/revision/latest?path-prefix=en';

        expect(normalizeImageUrl(url)).toBe(url);
    });

    it('повертає оригінал при невалідному URL', () => {
        const invalid = 'not-a-url';

        expect(normalizeImageUrl(invalid)).toBe(invalid);
    });
});

describe('isSupabaseStorageUrl', () => {
    it("true для публічного об'єкта Supabase Storage", () => {
        expect(
            isSupabaseStorageUrl(
                'https://mpvcaxsukbwzgrbvzmjj.supabase.co/storage/v1/object/public/spell-icons/fireball.png'
            )
        ).toBe(true);
    });

    it('false для іншого хоста', () => {
        expect(
            isSupabaseStorageUrl(
                'https://static.wikia.nocookie.net/x/images/a.png/revision/latest'
            )
        ).toBe(false);
    });

    it('false для хоста, що лише містить supabase.co', () => {
        expect(
            isSupabaseStorageUrl(
                'https://evil-supabase.co.example.com/storage/v1/object/public/a.png'
            )
        ).toBe(false);
    });

    it('false для не-public шляху Supabase', () => {
        expect(
            isSupabaseStorageUrl(
                'https://abc.supabase.co/storage/v1/object/sign/a.png?token=x'
            )
        ).toBe(false);
    });

    it('false для відносного шляху і data URL', () => {
        expect(isSupabaseStorageUrl('/screen-bg/battle-bg.jpg')).toBe(false);
        expect(isSupabaseStorageUrl('data:image/png;base64,AAAA')).toBe(false);
    });
});

describe('isHttpUrl', () => {
    it('true для http(s) з хостом', () => {
        expect(isHttpUrl('https://example.com/a.png')).toBe(true);
        expect(isHttpUrl(' http://example.com/a.png ')).toBe(true);
    });

    it('false для порожнього, відносного, data: і без хоста', () => {
        expect(isHttpUrl('')).toBe(false);
        expect(isHttpUrl('/screen-bg/a.jpg')).toBe(false);
        expect(isHttpUrl('data:image/png;base64,AAAA')).toBe(false);
        expect(isHttpUrl('https://')).toBe(false);
        expect(isHttpUrl('abc')).toBe(false);
    });
});

describe('isBundledStaticAsset', () => {
    it('accepts bundled public images and rejects other paths and hosts', () => {
        expect(isBundledStaticAsset('/example-demo/maps/briarwood.svg')).toBe(
            true
        );
        expect(isBundledStaticAsset('/battle-maps/nicolas-tomb.webp')).toBe(
            true
        );
        expect(isBundledStaticAsset('/example-demo/maps/../secret.svg')).toBe(
            false
        );
        expect(isBundledStaticAsset('/other/map.svg')).toBe(false);
        expect(
            isBundledStaticAsset('https://evil.example/example-demo/maps/a.svg')
        ).toBe(false);
    });
});

describe('sharedAssetPath', () => {
    it('будує шлях sets/<slug>/<hash><ext>', () => {
        expect(sharedAssetPath('5e SRD 5.2', 'abc', '.webp')).toBe(
            'sets/5e-srd-5-2/abc.webp'
        );
    });

    it('порожній slug замінюється на set', () => {
        expect(sharedAssetPath('Вогонь', 'abc', '.png')).toBe(
            'sets/set/abc.png'
        );
    });
});

describe('templateAssetPath', () => {
    it('builds templates/<key>/<kind>/<slug>-<sha8>.webp', () => {
        expect(
            templateAssetPath('grim-d100', 'careers', 'rat-catcher', 'ab12cd34')
        ).toBe('templates/grim-d100/careers/rat-catcher-ab12cd34.webp');
    });
});

describe('isSharedAssetUrl', () => {
    afterEach(() => vi.unstubAllEnvs());

    const base = 'https://proj.supabase.co/storage/v1/object/public';

    it('true для public URL нашого проєкту під sets/', () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proj.supabase.co');
        expect(
            isSharedAssetUrl(`${base}/unit-icons/sets/5e-srd-5-2/abc.webp`)
        ).toBe(true);
    });

    it('true для templates/ у бакеті іконок, зокрема career-icons', () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proj.supabase.co');
        expect(
            isSharedAssetUrl(
                `${base}/career-icons/templates/grim-d100/careers/rat-catcher-ab12cd34.webp`
            )
        ).toBe(true);
        expect(
            isSharedAssetUrl(
                `${base}/spell-icons/templates/srd-5.2/spells/fireball-ab12cd34.webp`
            )
        ).toBe(true);
    });

    it('false для {campaignId}/… та чужого хоста', () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proj.supabase.co');
        expect(
            isSharedAssetUrl(`${base}/unit-icons/cmabc/units/goblin-1234.webp`)
        ).toBe(false);
        expect(
            isSharedAssetUrl(
                'https://other.supabase.co/storage/v1/object/public/unit-icons/sets/x/a.webp'
            )
        ).toBe(false);
        expect(isSharedAssetUrl('not a url')).toBe(false);
        expect(isSharedAssetUrl(`${base}/scene-slides/sets/x/y.webp`)).toBe(
            false
        );
    });
});

describe('toMediaUrl', () => {
    afterEach(() => vi.unstubAllEnvs());

    const SB = 'https://proj.supabase.co';

    const MEDIA = 'https://media.example.workers.dev';

    const useMedia = () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', SB);
        vi.stubEnv('NEXT_PUBLIC_MEDIA_BASE_URL', MEDIA);
    };

    it('swaps the project storage host for the media host keeping path and query', () => {
        useMedia();
        expect(
            toMediaUrl(`${SB}/storage/v1/object/public/unit-icons/a.webp?t=1`)
        ).toBe(`${MEDIA}/storage/v1/object/public/unit-icons/a.webp?t=1`);
    });

    it('keeps encoded and non-ASCII paths intact', () => {
        useMedia();
        expect(
            toMediaUrl(
                `${SB}/storage/v1/object/public/world-maps/c1/%D0%BA%D0%B0%D1%80%D1%82%D0%B0%20a.webp`
            )
        ).toBe(
            `${MEDIA}/storage/v1/object/public/world-maps/c1/%D0%BA%D0%B0%D1%80%D1%82%D0%B0%20a.webp`
        );
    });

    it('is a no-op when NEXT_PUBLIC_MEDIA_BASE_URL is unset', () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', SB);

        const url = `${SB}/storage/v1/object/public/unit-icons/a.webp`;

        expect(toMediaUrl(url)).toBe(url);
    });

    it.each([
        'https://static.wikia.nocookie.net/x/images/a.png/revision/latest',
        'data:image/png;base64,AAAA',
        'blob:https://app.example/1234',
        '/battle-maps/nicolas-tomb.webp',
        'not-a-url',
        'https://other.supabase.co/storage/v1/object/public/unit-icons/a.webp',
    ])('leaves %s untouched', (src) => {
        useMedia();
        expect(toMediaUrl(src)).toBe(src);
    });

    it('is idempotent; the media host is a render host, never persistable project storage', () => {
        useMedia();

        const media = `${MEDIA}/storage/v1/object/public/unit-icons/a.webp`;

        expect(toMediaUrl(media)).toBe(media);
        expect(isSupabaseStorageUrl(media)).toBe(true);
        expect(isHostedOnProjectStorage(media)).toBe(false);
    });

    it('a media-host URL on another host is not project storage', () => {
        useMedia();
        expect(
            isHostedOnProjectStorage(
                'https://evil.workers.dev/storage/v1/object/public/unit-icons/a.webp'
            )
        ).toBe(false);
    });
});

describe('isImageSrc', () => {
    it.each([
        'https://a.example/x.png',
        ' https://a.example/x y.png\n',
        'HTTPS://a.example/x.png',
        '/maps/a.webp',
        'data:image/png;base64,AAAA',
        'blob:https://a.example/1',
    ])('accepts %j', (src) => {
        expect(isImageSrc(src)).toBe(true);
    });

    it.each([
        '/\t/evil.example/x y.png',
        '/\n/evil.example/x.png',
        '/\\evil.example/x.png',
        'https:\\\\evil.example/x.png',
        'https://ev\u0000il.example/x.png',
        'javascript:alert(1)',
        'elf.png',
        'https://',
        'http://[',
        '',
    ])('refuses %j', (src) => {
        expect(isImageSrc(src)).toBe(false);
    });

    it('only links and site paths are stored', () => {
        expect(isImageLink('https://a.example/x.png')).toBe(true);
        expect(isImageLink('/maps/a.webp')).toBe(true);
        expect(isImageLink('data:image/png;base64,AAAA')).toBe(false);
        expect(isImageLink('DATA:image/png;base64,AAAA')).toBe(false);
        expect(isImageLink('blob:https://a.example/1')).toBe(false);
    });
});

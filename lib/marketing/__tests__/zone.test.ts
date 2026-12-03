import { describe, expect, it } from 'vitest';

import {
    isAuthFallback,
    isMarketingPath,
    marketingRewriteTarget,
} from '@/lib/marketing/zone';

describe('isMarketingPath', () => {
    it.each([
        '/',
        '/uk',
        '/sitemap.xml',
        '/robots.txt',
        '/indexnow.txt',
        '/blog',
        '/blog/post-1',
        '/uk/blog',
        '/uk/blog/post',
        '/site-static/a/b.js',
        '/site-assets/x.webp',
    ])('%s is marketing', (p) => expect(isMarketingPath(p)).toBe(true));

    it.each([
        '/privacy',
        '/uk/privacy',
        '/terms',
        '/cookies',
        '/blogger',
        '/uk/other',
        '/campaigns',
        '/sign-in',
        '/api/blog',
        '/site-staticx',
    ])('%s stays in the tracker', (p) =>
        expect(isMarketingPath(p)).toBe(false)
    );
});

describe('isAuthFallback', () => {
    it('only for / and /uk with code or token_hash', () => {
        expect(isAuthFallback('/', new URLSearchParams('code=1'))).toBe(true);
        expect(isAuthFallback('/uk', new URLSearchParams('token_hash=x'))).toBe(
            true
        );
        expect(isAuthFallback('/', new URLSearchParams('a=1'))).toBe(false);
        expect(isAuthFallback('/blog', new URLSearchParams('code=1'))).toBe(
            false
        );
    });
});

describe('marketingRewriteTarget', () => {
    it('keeps path and query on the marketing origin', () => {
        expect(
            marketingRewriteTarget(
                '/blog/a',
                '?x=1',
                'https://cms.critnest.com'
            )?.href
        ).toBe('https://cms.critnest.com/blog/a?x=1');
    });

    it('is null outside the zone', () => {
        expect(
            marketingRewriteTarget('/privacy', '', 'https://cms.critnest.com')
        ).toBeNull();
    });
});

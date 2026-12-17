import { describe, expect, it } from 'vitest';

import {
    defaultLocaleRedirect,
    isAuthFallback,
    isMarketingPath,
    MARKETING_ZONE_HEADER,
    marketingRequestHeaders,
    marketingRewriteTarget,
} from '@/lib/marketing/zone';
import { config } from '@/proxy';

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
        '/features',
        '/features/dnd-initiative-tracker',
        '/uk/features',
        '/uk/features/dnd-battle-map',
        '/privacy',
        '/terms',
        '/refunds',
        '/cookies',
        '/uk/privacy',
        '/uk/terms',
        '/uk/refunds',
        '/uk/cookies',
    ])('%s is marketing', (p) => expect(isMarketingPath(p)).toBe(true));

    it.each([
        '/privacyx',
        '/uk/privacy/x',
        '/blogger',
        '/featuresx',
        '/features-old/a',
        '/uk/featuresx',
        '/uk/other',
        '/campaigns',
        '/sign-in',
        '/api/blog',
        '/site-static/a.js',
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
            marketingRewriteTarget('/campaigns', '', 'https://cms.critnest.com')
        ).toBeNull();
    });
});

describe('marketingRequestHeaders', () => {
    it('strips credentials, keeps only the locale cookie, adds the secret', () => {
        const h = marketingRequestHeaders(
            new Headers({
                cookie: 'sb-token=abc; NEXT_LOCALE=uk; other=1',
                authorization: 'Bearer x',
                'x-forwarded-host': 'tracker.example',
                accept: 'text/html',
            }),
            's3'
        );

        expect(h.get('cookie')).toBe('NEXT_LOCALE=uk');
        expect(h.has('authorization')).toBe(false);
        expect(h.has('x-forwarded-host')).toBe(false);
        expect(h.get('accept')).toBe('text/html');
        expect(h.get(MARKETING_ZONE_HEADER)).toBe('s3');
    });

    it('drops the cookie header when there is no locale cookie', () => {
        const h = marketingRequestHeaders(
            new Headers({ cookie: 'sb-token=abc' }),
            's3'
        );

        expect(h.has('cookie')).toBe(false);
    });
});

describe('proxy matcher', () => {
    it('lists blog and xml entries skipped by the generic regex', () => {
        expect(config.matcher).toEqual(
            expect.arrayContaining([
                '/blog/:path*',
                '/uk/blog/:path*',
                '/features/:path*',
                '/uk/features/:path*',
                '/sitemap.xml',
                '/robots.txt',
                '/indexnow.txt',
            ])
        );
    });

    it('never runs on marketing assets, including the extensionless image optimizer', () => {
        const generic = new RegExp(`^${config.matcher[0]}$`);

        expect(generic.test('/site-static/_next/image?url=%2Fx.png')).toBe(
            false
        );
        expect(generic.test('/site-assets/brand/logo')).toBe(false);
        expect(generic.test('/campaigns')).toBe(true);
    });
});

describe('defaultLocaleRedirect', () => {
    it.each([
        ['/en', '/'],
        ['/en/blog', '/blog'],
        ['/en/blog/post-1', '/blog/post-1'],
        ['/en/features', '/features'],
        ['/en/features/dnd-battle-map', '/features/dnd-battle-map'],
    ])('%s -> %s', (from, to) => expect(defaultLocaleRedirect(from)).toBe(to));

    it.each([
        '/',
        '/uk',
        '/blog',
        '/english',
        '/en/campaigns',
        '/en/featuresx',
        '/sign-in',
    ])('%s is left alone', (p) => expect(defaultLocaleRedirect(p)).toBeNull());
});

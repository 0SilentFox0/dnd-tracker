import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { externalLinks } from '../external-links';

const STORAGE = 'https://project.supabase.co/storage/v1/object/public';

const links = (value: unknown) => [...externalLinks(value)];

beforeEach(() =>
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co')
);
afterEach(() => vi.unstubAllEnvs());

describe('externalLinks', () => {
    it('finds links in nested documents, slides, keys and plain text', () => {
        expect(
            links({
                content: [
                    { type: 'image', attrs: { src: 'https://a.example/1.png' } },
                    {
                        type: 'text',
                        text: 'see https://b.example/x.',
                        marks: [
                            {
                                type: 'link',
                                attrs: { href: 'http://c.example' },
                            },
                        ],
                    },
                ],
                note: '**![x](https://d.example/i.png)**',
                'https://e.example/key': true,
            }).sort()
        ).toEqual([
            'http://c.example/',
            'https://a.example/1.png',
            'https://b.example/x',
            'https://d.example/i.png',
            'https://e.example/key',
        ]);
    });

    it.each([
        ['//evil.example/a', 'https://evil.example/a'],
        ['\\\\evil.example/a', 'https://evil.example/a'],
        ['https:evil.example/a', 'https://evil.example/a'],
        ['HTTPS:\\evil.example\\a', 'https://evil.example/a'],
        ['ht\ntps://evil.example/a', 'https://evil.example/a'],
        ['\u0001//evil.example/a', 'https://evil.example/a'],
        [
            '/_next/image?url=https%3A%2F%2Fevil.example%2Fa',
            'https://evil.example/a',
        ],
        ['wss://evil.example/a', 'wss://evil.example/a'],
        ['/\\evil.example/a', 'https://evil.example/a'],
        ['https:///evil.example/a', 'https://evil.example/a'],
        ['https://%65vil.example/a', 'https://evil.example/a'],
        ['https://evil\u3002example/a', 'https://evil.example/a'],
        ['https://\u0435vil.example/a', 'https://xn--vil-qdd.example/a'],
        ['/\t/evil.example/a', 'https://evil.example/a'],
        ['/\t/evil.example/x y.png', 'https://evil.example/x%20y.png'],
        ['/\r\n/evil.example/x y.png', 'https://evil.example/x%20y.png'],
        ['\u00a0/\t/evil.example/x y', 'https://evil.example/x%20y'],
        ["'\t/\t/evil.example/x y", 'https://evil.example/x%20y'],
        [
            '/_next/image?url=%68ttps%3A%2F%2Fevil.example%2Fa&w=64',
            'https://evil.example/a',
        ],
        ['/_next/image?url=%2F%2Fevil.example%2Fa', 'https://evil.example/a'],
    ])('reads %j the way a URL parser does', (raw, expected) => {
        expect(links(raw)).toEqual([expected]);
    });

    // the browser is the reference: whatever host it opens must be reported
    it.each([
        'https://user:pass@evil.example/a b?d=1',
        'HTTPS:\\\\evil.example/a b',
        'https://ev\til.example/a',
        'https://project.supabase.co\\.evil.example/a b',
        '//evil.example:8443/a b#c',
        'http:evil.example/a b',
    ])('reports exactly what an <img src=%j> opens', (raw) => {
        const opened = new URL(raw, 'https://critnest.example').href;

        expect(links({ icon: raw })).toContain(opened);
    });

    it('a space does not cut the address off: another query is another link', () => {
        expect(links('https://a.example/x y.png?d=secret')).toContain(
            'https://a.example/x%20y.png?d=secret'
        );
    });

    it('reads addresses inside a JSON text cell the way an import parses it', () => {
        expect(
            links(
                String.raw`{"icon":"\u0068ttps:\/\/evil.example\/a","list":["\/\t\/b.example\/x y"]}`
            )
        ).toEqual(
            expect.arrayContaining([
                'https://evil.example/a',
                'https://b.example/x%20y',
            ])
        );
    });

    it('finds encoded addresses inside a text', () => {
        expect(
            links('see ![x](/_next/image?url=https%3A%2F%2Fevil.example%2Fa)')
        ).toContain('https://evil.example/a');
    });

    it('ignores project storage, relative paths, data URLs and ordinary text', () => {
        expect(
            links([
                `${STORAGE}/units/c/a.webp`,
                '/battle-maps/forest.webp',
                'data:image/png;base64,AAAA//BBBB',
                `${STORAGE}/units/c/a b.webp`,
                'either/or, 1d6 // 2, note: http is a protocol',
                '// a comment',
                'What is it? a=1&b=2',
                '[draft] {name}: 1/2',
                '100% / 50%2',
                42,
                null,
            ])
        ).toEqual([]);
    });

    it('a foreign host cannot pose as project storage', () => {
        expect(
            links([
                'https://project.supabase.co@evil.example/storage/v1/object/public/a',
                'https://project.supabase.co.evil.example/storage/v1/object/public/a',
            ])
        ).toHaveLength(2);
    });

    it('all forms of one YouTube video are the same link', () => {
        expect(
            links([
                'https://youtu.be/dQw4w9WgXcQ?si=abc',
                'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            ])
        ).toEqual(['https://www.youtube.com/watch?v=dQw4w9WgXcQ']);
    });

    it('stays linear on long hostile text', () => {
        const started = performance.now();

        links([
            '/'.repeat(1_000_000),
            `https://a.example/${'!'.repeat(1_000_000)}x`,
            '?a='.repeat(300_000),
            '['.repeat(1_000_000),
            'https%3a'.repeat(100_000),
            "'".repeat(1_000_000),
        ]);
        expect(performance.now() - started).toBeLessThan(2000);
    });
});

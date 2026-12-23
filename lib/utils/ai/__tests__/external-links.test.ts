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
    ])('reads %j the way a URL parser does', (raw, expected) => {
        expect(links(raw)).toEqual([expected]);
    });

    it('ignores project storage, relative paths, data URLs and ordinary text', () => {
        expect(
            links([
                `${STORAGE}/units/c/a.webp`,
                '/battle-maps/forest.webp',
                'data:image/png;base64,AAAA//BBBB',
                'either/or, 1d6 // 2, note: http is a protocol',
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

        links(['/'.repeat(1_000_000), `https://a.example/${'!'.repeat(1_000_000)}x`]);
        expect(performance.now() - started).toBeLessThan(2000);
    });
});

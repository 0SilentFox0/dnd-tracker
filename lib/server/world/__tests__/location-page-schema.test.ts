import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateLocationPageSchema } from '../location-page-schema';

import {
    LOCATION_FIELD_VALUE_MAX,
    LOCATION_GALLERY_MAX,
    LOCATION_TAG_MAX,
    LOCATION_TAGS_MAX,
} from '@/lib/constants/world';

const doc = { type: 'doc', content: [] };

describe('updateLocationPageSchema', () => {
    it('requires expectedVersion', () => {
        expect(updateLocationPageSchema.safeParse({ lore: doc }).success).toBe(
            false
        );
    });

    it('accepts a partial body', () => {
        expect(
            updateLocationPageSchema.safeParse({
                expectedVersion: 1,
                kind: 'city',
            }).success
        ).toBe(true);
    });

    it('accepts null to clear banner and kind', () => {
        expect(
            updateLocationPageSchema.safeParse({
                expectedVersion: 1,
                bannerUrl: null,
                kind: null,
            }).success
        ).toBe(true);
    });

    it('rejects unknown node types and non-url banners', () => {
        const bad = { type: 'doc', content: [{ type: 'script' }] };

        expect(
            updateLocationPageSchema.safeParse({
                expectedVersion: 1,
                lore: bad,
            }).success
        ).toBe(false);
        expect(
            updateLocationPageSchema.safeParse({
                expectedVersion: 1,
                bannerUrl: 'nope',
            }).success
        ).toBe(false);
    });

    it('rejects an oversized page', () => {
        const big = {
            type: 'doc',
            content: [{ type: 'text', text: 'x'.repeat(600 * 1024) }],
        };

        expect(
            updateLocationPageSchema.safeParse({
                expectedVersion: 1,
                lore: big,
            }).success
        ).toBe(false);
    });

    it('limits facts fields', () => {
        const fields = Array.from({ length: 31 }, (_, i) => ({
            key: `k${i}`,
            value: 'v',
        }));

        expect(
            updateLocationPageSchema.safeParse({
                expectedVersion: 1,
                facts: { tags: [], fields, text: doc },
            }).success
        ).toBe(false);
    });
});

describe('updateLocationPageSchema stage 2 fields', () => {
    const ok = (extra: Record<string, unknown>) =>
        updateLocationPageSchema.safeParse({ expectedVersion: 1, ...extra })
            .success;

    it('rejects a kind outside the template list', () => {
        expect(ok({ kind: 'spaceship' })).toBe(false);
        expect(ok({ kind: 'tavern' })).toBe(true);
    });

    it('limits the gallery size and requires urls', () => {
        const url = (i: number) => `https://s.example/g${i}.webp`;

        expect(
            ok({ gallery: Array.from({ length: LOCATION_GALLERY_MAX }, (_, i) => url(i)) })
        ).toBe(true);
        expect(
            ok({
                gallery: Array.from(
                    { length: LOCATION_GALLERY_MAX + 1 },
                    (_, i) => url(i)
                ),
            })
        ).toBe(false);
        expect(ok({ gallery: ['nope'] })).toBe(false);
    });

    it('limits tags and field sizes', () => {
        const tags = Array.from({ length: LOCATION_TAGS_MAX + 1 }, (_, i) => `t${i}`);

        expect(ok({ facts: { tags, fields: [], text: doc } })).toBe(false);
        expect(
            ok({
                facts: {
                    tags: ['x'.repeat(LOCATION_TAG_MAX + 1)],
                    fields: [],
                    text: doc,
                },
            })
        ).toBe(false);
        expect(
            ok({
                facts: {
                    tags: [],
                    fields: [{ key: 'k', value: 'v'.repeat(LOCATION_FIELD_VALUE_MAX + 1) }],
                    text: doc,
                },
            })
        ).toBe(false);
    });

    it('rejects a facts text image from a foreign host', () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');

        expect(
            ok({
                facts: {
                    tags: [],
                    fields: [],
                    text: {
                        type: 'doc',
                        content: [
                            {
                                type: 'image',
                                attrs: { src: 'https://evil.example/a.webp' },
                            },
                        ],
                    },
                },
            })
        ).toBe(false);
    });
});

describe('updateLocationPageSchema images', () => {
    const image = (attrs: Record<string, unknown>) => ({
        type: 'doc',
        content: [{ type: 'image', attrs }],
    });

    const parse = (attrs: Record<string, unknown>) =>
        updateLocationPageSchema.safeParse({
            expectedVersion: 1,
            lore: image(attrs),
        }).success;

    const host = 'https://abc.supabase.co';

    beforeEach(() => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', host);
    });

    it('accepts an image without a media id from project storage', () => {
        expect(
            parse({
                src: `${host}/storage/v1/object/public/world-maps/c/location/a.webp`,
            })
        ).toBe(true);
    });

    it('rejects an image without src or from a foreign host', () => {
        expect(parse({ alt: 'x' })).toBe(false);
        expect(parse({ src: 'https://evil.example/a.webp' })).toBe(false);
    });
});

describe('location links and roll tables', () => {
    const parse = (extra: Record<string, unknown>) =>
        updateLocationPageSchema.safeParse({ expectedVersion: 1, ...extra })
            .success;

    const ids = (n: number) => Array.from({ length: n }, (_, i) => `id${i}`);

    it('limits battle and track ids to 20 unique', () => {
        expect(parse({ battleIds: ids(20), trackIds: ids(20) })).toBe(true);
        expect(parse({ battleIds: ids(21) })).toBe(false);
        expect(parse({ trackIds: ['a', 'a'] })).toBe(false);
    });

    it('limits roll tables', () => {
        const table = (id: string, rows: string[] = ['a'], title = 'T') => ({
            id,
            title,
            rows,
        });

        expect(parse({ rollTables: [table('a'), table('b')] })).toBe(true);
        expect(parse({ rollTables: [table('a'), table('a')] })).toBe(false);
        expect(parse({ rollTables: ids(11).map((i) => table(i)) })).toBe(
            false
        );
        expect(parse({ rollTables: [table('a', [], 'x'.repeat(81))] })).toBe(
            false
        );
        expect(parse({ rollTables: [table('a', ids(51))] })).toBe(false);
        expect(parse({ rollTables: [table('a', ['x'.repeat(301)])] })).toBe(
            false
        );
    });
});

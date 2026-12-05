import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateLocationPageSchema } from '../location-page-schema';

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

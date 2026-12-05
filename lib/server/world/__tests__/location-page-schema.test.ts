import { describe, expect, it } from 'vitest';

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

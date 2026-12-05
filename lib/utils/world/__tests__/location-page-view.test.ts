import { describe, expect, it } from 'vitest';

import { toPlayerPage } from '../location-page-view';

import type { RichDoc } from '@/types/scenario';
import type { LocationPage } from '@/types/world-location';

const secretDoc = (visible: string): RichDoc => ({
    type: 'doc',
    content: [
        {
            type: 'paragraph',
            content: [
                { type: 'text', text: visible },
                {
                    type: 'text',
                    text: 'TOP-SECRET',
                    marks: [{ type: 'secret' }],
                },
            ],
        },
    ],
});

const page: LocationPage = {
    markerId: 'm1',
    bannerUrl: 'https://x/y.webp',
    gallery: [],
    kind: 'city',
    lore: secretDoc('lore'),
    facts: {
        tags: ['port'],
        fields: [{ key: 'Pop', value: '5000' }],
        text: secretDoc('facts'),
    },
    inside: secretDoc('inside'),
    battleIds: ['b1'],
    trackIds: ['t1'],
    rollTables: [{ id: 'r', title: 'Rumours', rows: ['a'] }],
    version: 4,
};

describe('toPlayerPage', () => {
    const out = toPlayerPage(page);

    const json = JSON.stringify(out);

    it('leaves no secret mark or secret text anywhere', () => {
        expect(json).not.toContain('"secret"');
        expect(json).not.toContain('TOP-SECRET');
    });

    it('drops DM-only keys', () => {
        for (const key of ['battleIds', 'trackIds', 'rollTables'])
            expect(out).not.toHaveProperty(key);
    });

    it('keeps public content and version', () => {
        expect(json).toContain('lore');
        expect(json).toContain('facts');
        expect(json).toContain('inside');
        expect(out.version).toBe(4);
        expect(out.facts.tags).toEqual(['port']);
        expect(out.bannerUrl).toBe('https://x/y.webp');
    });

    it('does not mutate the source page', () => {
        expect(JSON.stringify(page)).toContain('TOP-SECRET');
    });
});

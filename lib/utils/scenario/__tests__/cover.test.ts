import { describe, expect, it } from 'vitest';

import { scenarioContentSchema } from '@/lib/schemas/campaign/scenario';
import { sceneCover } from '@/lib/utils/scenario/cover';
import type { ScenarioContent, ScenarioRow } from '@/types/campaign/scenario';

const doc = { type: 'doc' as const, content: [] };

const row = (id: string, slide?: ScenarioRow['slide']): ScenarioRow => ({
    id,
    story: doc,
    notes: doc,
    ...(slide ? { slide } : {}),
});

const content = (over: Partial<ScenarioContent> = {}): ScenarioContent => ({
    legend: [],
    sections: [
        {
            id: 's1',
            title: 'a',
            played: false,
            rows: [row('r1'), row('r2', { deckId: 'd1', slideId: 'sl1' })],
        },
        {
            id: 's2',
            title: 'b',
            played: false,
            rows: [row('r3', { deckId: 'd2', slideId: 'sl2' })],
        },
    ],
    ...over,
});

describe('sceneCover', () => {
    it('explicit cover wins over slides', () => {
        expect(
            sceneCover(content({ cover: { deckId: 'dc', slideId: 'sc' } }))
        ).toEqual({ kind: 'cover', deckId: 'dc', slideId: 'sc' });
        expect(
            sceneCover(content({ cover: { url: 'https://x.y/a.png' } }))
        ).toEqual({ kind: 'url', url: 'https://x.y/a.png' });
    });

    it('falls back to the first row with a slide', () => {
        expect(sceneCover(content())).toEqual({
            kind: 'slide',
            deckId: 'd1',
            slideId: 'sl1',
        });
    });

    it('falls back to default when nothing is set', () => {
        expect(sceneCover(content({ sections: [] }))).toEqual({
            kind: 'default',
        });
    });
});

describe('cover schema', () => {
    it('accepts a slide cover and omission, keeps the field', () => {
        const parsed = scenarioContentSchema.safeParse(
            content({ cover: { deckId: 'd', slideId: 's' } })
        );

        expect(parsed.success && parsed.data.cover).toEqual({
            deckId: 'd',
            slideId: 's',
        });
        expect(scenarioContentSchema.safeParse(content()).success).toBe(true);
    });

    it('rejects javascript: and foreign urls', () => {
        for (const url of [
            'javascript:alert(1)',
            'http://evil.example/a.png',
            'https://evil.example/a.png',
        ]) {
            expect(
                scenarioContentSchema.safeParse(content({ cover: { url } }))
                    .success
            ).toBe(false);
        }
    });
});

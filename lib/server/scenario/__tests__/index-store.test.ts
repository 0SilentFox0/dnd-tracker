import { describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const queryRaw = vi.fn();

const executeRaw = vi.fn();

fakeModule('@/lib/db', () => ({
    prisma: { $queryRaw: queryRaw, $executeRaw: executeRaw },
}));

import {
    loadSummaryRelations,
    refreshPageFacts,
} from '@/lib/server/scenario/index-store';
import type { ScenarioContent } from '@/types/scenario';

describe('loadSummaryRelations', () => {
    it('returns relations of present pages, skipping missing, legacy and invalid summaries', async () => {
        queryRaw.mockResolvedValueOnce([
            {
                pageId: 'p1',
                relations: [{ a: 'unit:1', b: 'unit:2', label: 'allies' }],
            },
            { pageId: 'p2', relations: null },
            {
                pageId: 'p3',
                relations: [
                    { a: 'unit:1', b: 'unit:2', label: 'x'.repeat(500) },
                ],
            },
            {
                pageId: 'gone',
                relations: [{ a: 'unit:1', b: 'unit:2', label: 'late' }],
            },
        ]);

        expect(
            await loadSummaryRelations('camp', new Set(['p1', 'p2', 'p3']))
        ).toEqual([{ a: 'unit:1', b: 'unit:2', label: 'allies' }]);
    });
});

describe('refreshPageFacts', () => {
    const content = {
        legend: [],
        sections: [
            {
                id: 's1',
                title: 'Scene',
                played: false,
                rows: [
                    {
                        id: 'r1',
                        notes: { type: 'doc', content: [] },
                        story: {
                            type: 'doc',
                            content: [
                                {
                                    type: 'paragraph',
                                    content: [
                                        {
                                            type: 'mention',
                                            attrs: {
                                                type: 'marker',
                                                id: 'k1',
                                                label: 'Tavern',
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    },
                ],
            },
        ],
    } as unknown as ScenarioContent;

    it('upserts the facts extracted from the saved content', async () => {
        executeRaw.mockResolvedValueOnce(1);

        await refreshPageFacts('p1', 'camp', 4, content);

        const args = executeRaw.mock.calls[0].slice(1);

        expect(args.slice(0, 3)).toEqual(['camp', 4, expect.any(String)]);
        expect(args[2]).toContain('"id":"k1"');
        expect(args[3]).toBe('p1');
    });

    it('swallows a database failure', async () => {
        executeRaw.mockRejectedValueOnce(new Error('db down'));
        vi.spyOn(console, 'error').mockImplementation(() => undefined);

        await expect(
            refreshPageFacts('p1', 'camp', 4, content)
        ).resolves.toBeUndefined();
    });
});

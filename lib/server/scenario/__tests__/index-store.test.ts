import { describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const queryRaw = vi.fn();

const executeRaw = vi.fn();

const indexFindMany = vi.fn();

const pageFindMany = vi.fn();

fakeModule('@/lib/db', () => ({
    prisma: {
        $queryRaw: queryRaw,
        $executeRaw: executeRaw,
        scenarioPageIndex: { findMany: indexFindMany },
        scenarioPage: { findMany: pageFindMany },
    },
}));

import {
    ensureFreshIndex,
    loadSummaryRelations,
    refreshPageFacts,
} from '@/lib/server/scenario/index-store';
import type { ScenarioContent } from '@/types/campaign/scenario';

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

describe('ensureFreshIndex', () => {
    const pageContent = (markerId: string | null) => ({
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
                            content: markerId
                                ? [
                                      {
                                          type: 'paragraph',
                                          content: [
                                              {
                                                  type: 'mention',
                                                  attrs: {
                                                      type: 'marker',
                                                      id: markerId,
                                                      label: 'M',
                                                  },
                                              },
                                          ],
                                      },
                                  ]
                                : [],
                        },
                    },
                ],
            },
        ],
    });

    it('rebuilds stale and missing rows, skips fresh ones', async () => {
        pageFindMany
            .mockResolvedValueOnce([
                { id: 'fresh', version: 1 },
                { id: 'stale', version: 3 },
                { id: 'missing', version: 1 },
            ])
            .mockResolvedValueOnce([
                { id: 'stale', version: 3, content: pageContent(null) },
                { id: 'missing', version: 1, content: pageContent('k9') },
            ]);
        indexFindMany.mockResolvedValueOnce([
            { pageId: 'fresh', version: 1, facts: { sections: [] } },
            {
                pageId: 'stale',
                version: 2,
                facts: {
                    sections: [
                        {
                            id: 's1',
                            title: 'Scene',
                            refs: [{ type: 'marker', id: 'old' }],
                        },
                    ],
                },
            },
        ]);
        executeRaw.mockClear();
        executeRaw.mockResolvedValue(1);

        await ensureFreshIndex('camp');

        expect(pageFindMany.mock.calls[1][0].where.id.in).toEqual([
            'stale',
            'missing',
        ]);

        const writes = executeRaw.mock.calls.map((c) => ({
            page: c[c.length - 1],
            facts: c[3] as string,
        }));

        expect(writes).toHaveLength(2);
        expect(writes.find((w) => w.page === 'stale')?.facts).not.toContain(
            '"id":"old"'
        );
        expect(writes.find((w) => w.page === 'missing')?.facts).toContain(
            '"id":"k9"'
        );
    });
});

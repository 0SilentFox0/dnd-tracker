import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    notify: vi.fn(),
    prisma: {
        scenarioPage: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(async (_args: unknown) => ({ count: 1 })),
        },
        compendiumEntry: { count: vi.fn(async () => 0) },
    },
}));

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));
vi.mock('@/lib/server/content/write', () => ({
    withCampaignRuntimeWrite: async (_id: string, cb: () => unknown) => cb(),
}));
vi.mock('@/lib/server/content/write-context', () => ({
    markContentDirty: vi.fn(),
    afterContentCommit: vi.fn(),
}));
vi.mock('@/lib/server/acquaintances/reveal', () => ({
    notifyRevealForContentChange: h.notify,
}));
vi.mock('@/lib/server/scenario/index-store', () => ({
    refreshPageFacts: vi.fn(),
}));
vi.mock('@/lib/server/scenario/summary-store', () => ({
    refreshSummaryFreshness: vi.fn(),
}));
vi.mock('@/lib/server/assistant/proposals/media', () => ({
    openSlideUrls: async () => [],
    discardSlideFiles: async () => {},
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: async () => ({ userId: 'u' }),
}));

import { patchScenarioSectionHandler } from '@/app/api/campaigns/[id]/scenario/[pageId]/sections/[sectionId]/section-handler';
import { runScenarioOperation } from '@/lib/server/scenario/action-service';
import { sessionDmActor } from '@/lib/utils/api/access/actor';

const section = (id: string, played: boolean) => ({
    id,
    title: id,
    played,
    rows: [],
});

const page = {
    id: 'p',
    campaignId: 'c',
    title: 'T',
    kind: 'scene',
    status: 'draft',
    version: 1,
    content: {
        legend: [],
        sections: [section('a', true), section('b', false)],
    },
};

const markedPlayed = () =>
    h.prisma.scenarioPage.updateMany.mock.calls.some(
        ([args]) =>
            (args as { data: { status?: string } }).data.status === 'played'
    );

const patch = (sectionId: string, played: boolean) =>
    patchScenarioSectionHandler(
        new Request('http://localhost', {
            method: 'PATCH',
            body: JSON.stringify({ played }),
        }),
        'c',
        'p',
        sectionId
    );

describe('a played scene and its sections stay in step', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.prisma.scenarioPage.findFirst.mockResolvedValue(page);
        h.prisma.scenarioPage.findUnique.mockResolvedValue(page);
        h.prisma.scenarioPage.update.mockResolvedValue({
            ...page,
            updatedAt: new Date(),
        });
    });

    it('the last section ticked on the page marks the scene played', async () => {
        expect((await patch('b', true)).status).toBe(200);
        expect(markedPlayed()).toBe(true);
    });

    it('unticking a section does not', async () => {
        await patch('a', false);
        expect(markedPlayed()).toBe(false);
    });

    it('marking the whole scene played announces its sections', async () => {
        await runScenarioOperation(
            sessionDmActor('c', 'u'),
            'meta',
            { id: 'p', patch: { status: 'played' } },
            undefined,
            'uk'
        );
        expect(h.notify).toHaveBeenCalledOnce();
    });
});

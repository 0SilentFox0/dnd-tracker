import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    removed: vi.fn(async (_campaignId: string, _urls: string[]) => {}),
    show: null as unknown,
    tasks: [] as (() => Promise<void>)[],
}));

vi.mock('next/server', async (original) => ({
    ...(await original<typeof import('next/server')>()),
    after: (task: () => Promise<void>) => void h.tasks.push(task),
}));
vi.mock('@/lib/utils/api/access/as-dm', () => ({
    withDM: (_id: string, _action: string, run: () => unknown) => run(),
}));
vi.mock('@/lib/server/show/deck-store', () => ({
    loadOwnedDeck: async () => ({
        id: 'd',
        slides: [
            { id: 's1', imageUrl: 'https://x/cover.webp' },
            { id: 's2', imageUrl: 'https://x/other.webp' },
        ],
    }),
    urlsUsedElsewhere: async () => new Set(),
}));
vi.mock('@/lib/server/show/deck-operations', () => ({
    deleteDeckRecord: async () => ({}),
}));
vi.mock('@/lib/server/show/show-store', () => ({
    readShowState: async () => h.show,
}));
vi.mock('@/lib/supabase/storage/scene-slide-storage', () => ({
    removeSlideFiles: h.removed,
}));
vi.mock('@/lib/schemas/campaign/show', async (original) => ({
    ...(await original<typeof import('@/lib/schemas/campaign/show')>()),
    readSlides: (slides: unknown) => slides,
}));

import { deleteDeckHandler } from '@/app/api/campaigns/[id]/decks/deck-handlers';

describe('the curtain cover keeps its image', () => {
    beforeEach(() => {
        h.removed.mockClear();
        h.tasks.length = 0;
    });

    it('deleting its deck leaves the file on show', async () => {
        h.show = {
            deckId: null,
            slide: null,
            cover: {
                deckId: 'd',
                slide: { id: 's1', imageUrl: 'https://x/cover.webp' },
            },
            seq: 3,
        };

        await deleteDeckHandler('c', 'd');
        for (const task of h.tasks) await task();

        expect(h.removed).toHaveBeenCalledWith('c', ['https://x/other.webp']);
    });
});

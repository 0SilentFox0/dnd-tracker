import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { searchShowMediaHandler } from '../media-handler';

const mocks = vi.hoisted(() => ({
    access: vi.fn(),
    search: vi.fn(),
    lookup: vi.fn(),
}));

vi.mock('@/lib/server/show/media-search', () => ({
    searchShowMedia: mocks.search,
    lookupShowMedia: mocks.lookup,
}));
vi.mock('@/lib/utils/api/api-auth', () => ({ requireDM: mocks.access }));

const call = (qs: string) =>
    searchShowMediaHandler(new Request(`http://x/api/m${qs}`), 'c1');

describe('show media handler', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.access.mockResolvedValue({ userId: 'u', isDM: true });
        mocks.search.mockResolvedValue([]);
        mocks.lookup.mockResolvedValue(null);
    });

    it('rejects a player', async () => {
        mocks.access.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );

        expect((await call('?q=a')).status).toBe(403);
        expect(mocks.search).not.toHaveBeenCalled();
    });

    it('trims and caps q at 60 chars', async () => {
        await call(`?q=${encodeURIComponent('  ' + 'a'.repeat(80))}`);

        expect(mocks.search).toHaveBeenCalledWith('c1', 'a'.repeat(60));
    });

    it('answers 400 for a malformed ref', async () => {
        expect((await call('?ref=spell:1')).status).toBe(400);
        expect((await call('?ref=unit:')).status).toBe(400);
        expect(mocks.lookup).not.toHaveBeenCalled();
    });

    it('looks up a valid ref', async () => {
        mocks.lookup.mockResolvedValue({
            type: 'unit',
            id: 'u-1',
            label: 'Imp',
            imageUrl: 'a',
        });

        const res = await call('?ref=unit:u-1');

        expect(mocks.lookup).toHaveBeenCalledWith('c1', {
            type: 'unit',
            id: 'u-1',
        });
        expect(await res.json()).toHaveLength(1);
    });
});

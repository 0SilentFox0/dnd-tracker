import { afterEach, describe, expect, it, vi } from 'vitest';

import { updateBattle } from '../battles';

describe('updateBattle', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('asks for the changed fields only', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
            Response.json({ id: 'b1', version: 2, changed: {} })
        );

        vi.stubGlobal('fetch', fetchMock);
        await updateBattle('c1', 'b1', { name: 'Gate' });

        expect(fetchMock.mock.calls[0][0]).toBe(
            '/api/campaigns/c1/battles/b1?changedOnly=1'
        );
    });
});

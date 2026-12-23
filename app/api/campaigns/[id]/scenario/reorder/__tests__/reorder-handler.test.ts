import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { reorderScenarioHandler } from '../reorder-handler';

const h = vi.hoisted(() => ({ access: vi.fn(), reorder: vi.fn() }));

vi.mock('@/lib/utils/api/api-auth', () => ({ requireDM: h.access }));
vi.mock('@/lib/server/scenario/reorder', () => ({
    reorderScenarioPages: h.reorder,
}));

const send = (body: unknown) =>
    reorderScenarioHandler(
        new Request('http://localhost', {
            method: 'PUT',
            body: JSON.stringify(body),
        }),
        'c'
    );

describe('reorder scenario pages', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.access.mockResolvedValue({ userId: 'u', isDM: true });
        h.reorder.mockResolvedValue([{ id: 'b' }]);
    });

    it('passes the order on as the DM of this campaign', async () => {
        const response = await send({ ids: ['b', 'a'] });

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual([{ id: 'b' }]);
        expect(h.reorder).toHaveBeenCalledWith(
            expect.objectContaining({ campaignId: 'c', userId: 'u' }),
            ['b', 'a']
        );
    });

    it('a player gets the refusal of the access check', async () => {
        h.access.mockResolvedValue(NextResponse.json({}, { status: 403 }));

        expect((await send({ ids: ['b', 'a'] })).status).toBe(403);
        expect(h.reorder).not.toHaveBeenCalled();
    });

    it.each([{ ids: ['a'] }, { ids: ['a', 'a'] }, { ids: 'ab' }, {}])(
        'refuses %j',
        async (body) => {
            expect((await send(body)).status).toBe(400);
            expect(h.reorder).not.toHaveBeenCalled();
        }
    );
});

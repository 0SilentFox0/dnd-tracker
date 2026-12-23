import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as battlesRoute from '@/app/api/campaigns/[id]/battles/route';
import { prisma } from '@/lib/db';
import { fakeModule } from '@/lib/test/fake-modules';
import * as apiAuth from '@/lib/utils/api/api-auth';
fakeModule('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(),
}));
fakeModule('@/lib/db', () => ({
    prisma: { battleScene: { findMany: vi.fn() } },
}));

const get = async (query: string) => {
    const { GET } = battlesRoute;

    return GET(new Request(`http://x/api/campaigns/c1/battles${query}`), {
        params: Promise.resolve({ id: 'c1' }),
    });
};

describe('GET /battles?brief=1', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(apiAuth.requireDM).mockResolvedValue({
            userId: 'dm',
            isDM: true,
        } as never);
        vi.mocked(prisma.battleScene.findMany).mockResolvedValue([
            { id: 'b1', name: 'Засідка', status: 'prepared' },
        ] as never);
    });

    it('лише id/name/status', async () => {
        const res = await get('?brief=1');

        expect(await res.json()).toEqual([
            { id: 'b1', name: 'Засідка', status: 'prepared' },
        ]);
        expect(
            vi.mocked(prisma.battleScene.findMany).mock.calls[0][0]
        ).toMatchObject({
            where: { campaignId: 'c1' },
            select: { id: true, name: true, status: true },
        });
    });

    it('гравець — 403 без читання боїв', async () => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue(
            NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        );

        expect((await get('?brief=1')).status).toBe(403);
        expect(prisma.battleScene.findMany).not.toHaveBeenCalled();
    });
});

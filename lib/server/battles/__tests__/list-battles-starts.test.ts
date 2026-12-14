import { describe, expect, it, vi } from 'vitest';

const findMany = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: { battleScene: { findMany } } }));

import { listCampaignBattles } from '@/lib/server/battles/list-battles';

const row = {
    id: 'b1',
    participants: [
        { id: 'u1', type: 'unit', side: 'ally', quantity: 1, starts: [{ x: 1, y: 1 }] },
    ],
};

describe('listCampaignBattles: starts', () => {
    it('гравець не бачить starts, DM бачить', async () => {
        findMany.mockResolvedValue([row]);

        const player = await listCampaignBattles('c1', false);

        expect(JSON.stringify(player[0].participants)).not.toContain('starts');

        const dm = await listCampaignBattles('c1', true);

        expect(JSON.stringify(dm[0].participants)).toContain('starts');
    });
});

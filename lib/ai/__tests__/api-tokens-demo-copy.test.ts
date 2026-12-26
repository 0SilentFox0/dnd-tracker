import { beforeEach, describe, expect, it } from 'vitest';

import { verifyApiToken } from '@/lib/ai/mcp/api-tokens';
import { fakeModule } from '@/lib/test/fake-modules';

const db = { demoOwnerId: null as string | null };

fakeModule('@/lib/db', () => ({
    prisma: {
        apiToken: {
            findUnique: async () => ({
                id: 't',
                campaignId: 'c',
                userId: 'u',
                revokedAt: null,
                scopes: ['ai'],
                campaign: {
                    kind: 'campaign',
                    dmUserId: 'u',
                    demoOwnerId: db.demoOwnerId,
                },
            }),
            updateMany: async () => ({ count: 1 }),
        },
        campaignMember: { findMany: async () => [{ role: 'dm' }] },
        user: { findUnique: async () => ({ locale: 'en' }) },
    },
}));

describe('verifyApiToken for demo copies', () => {
    beforeEach(() => {
        db.demoOwnerId = null;
    });

    it('accepts a token of an ordinary campaign', async () => {
        expect(await verifyApiToken('dndt_x')).toMatchObject({
            campaignId: 'c',
            scopes: ['ai'],
        });
    });

    it('rejects a token that belongs to a demo copy', async () => {
        db.demoOwnerId = 'u';

        expect(await verifyApiToken('dndt_x')).toBeNull();
    });
});

import { beforeEach, describe, expect, it } from 'vitest';

import { verifyApiToken } from '@/lib/ai/mcp/api-tokens';
import { fakeModule } from '@/lib/test/fake-modules';

const db = {
    locale: null as string | null | undefined,
    memberRole: 'dm' as string | null,
    scopes: [] as string[],
};

fakeModule('@/lib/db', () => ({
    prisma: {
        apiToken: {
            findUnique: async () => ({
                id: 't',
                campaignId: 'c',
                userId: 'u',
                revokedAt: null,
                scopes: db.scopes,
                campaign: { demoOwnerId: null },
            }),
            updateMany: async () => ({ count: 1 }),
        },
        campaignMember: {
            findMany: async () =>
                db.memberRole ? [{ role: db.memberRole }] : [],
        },
        user: {
            findUnique: async () =>
                db.locale === undefined ? null : { locale: db.locale },
        },
    },
}));

describe('verifyApiToken locale', () => {
    beforeEach(() => {
        db.locale = null;
        db.memberRole = 'dm';
        db.scopes = [];
    });

    it.each([
        ['uk', 'uk'],
        ['en', 'en'],
        ['fr', 'en'],
        [null, 'en'],
        [undefined, 'en'],
    ])('owner locale %s -> %s', async (stored, expected) => {
        db.locale = stored;

        const result = await verifyApiToken('dndt_x');

        expect(typeof result === 'object' && result?.locale).toBe(expected);
    });
});

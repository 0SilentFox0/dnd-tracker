import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    dm: vi.fn(),
    access: vi.fn(),
    findSpell: vi.fn(),
    findProfile: vi.fn(),
    createProfile: vi.fn(),
    update: vi.fn(),
    findCampaign: vi.fn(),
    bump: vi.fn(),
    tx: { tag: 'tx' },
    ownedPath: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        $transaction: (cb: (tx: unknown) => unknown) => cb(m.tx),
        spell: { findFirst: m.findSpell },
        spellProfile: {
            findUnique: m.findProfile,
            create: m.createProfile,
            update: m.update,
        },
        campaign: { findUnique: m.findCampaign },
    },
}));
vi.mock('@/lib/server/campaigns/version', () => ({
    bumpContentVersion: m.bump,
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: m.access,
    requireDM: m.dm,
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    ownedSpellProfilePath: m.ownedPath,
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    getSpellProfileHandler,
    putSpellProfileHandler,
} from '@/lib/server/spells/profile-handlers';

const put = (body: unknown) =>
    new Request('http://x', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    });

const call = (body: unknown) => putSpellProfileHandler(put(body), 'c1', 'u1');

const emptyDoc = { type: 'doc', content: [] };

const row = (over: Record<string, unknown> = {}) => ({
    lore: emptyDoc,
    facts: { tags: [], fields: [], text: emptyDoc },
    gallery: [],
    version: 1,
    ...over,
});

describe('spell profile handlers', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        m.dm.mockResolvedValue({
            isDM: true,
            userId: 'u',
            campaign: { kind: 'campaign' },
        });
        m.access.mockResolvedValue({ isDM: true, userId: 'u' });
        m.findSpell.mockResolvedValue({ campaignId: 'c1' });
        m.findProfile.mockResolvedValue(null);
        m.findCampaign.mockResolvedValue({
            baseSourceId: null,
            baseVersion: null,
        });
        m.ownedPath.mockReturnValue(true);
        m.createProfile.mockImplementation(async ({ data }) => ({
            ...row(),
            ...data,
            version: 1,
        }));
    });

    it('rejects a non-DM on PUT', async () => {
        m.dm.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );

        expect((await call({ expectedVersion: 0 })).status).toBe(403);
    });

    it('returns 404 for a missing spell and 404 for another campaign', async () => {
        m.findSpell.mockResolvedValueOnce(null);

        expect((await call({ expectedVersion: 0 })).status).toBe(404);

        m.findSpell.mockResolvedValueOnce({ campaignId: 'other' });

        expect((await call({ expectedVersion: 0 })).status).toBe(404);
    });

    it('returns 400 with issues for an invalid body', async () => {
        const res = await call({ expectedVersion: -1 });

        expect(res.status).toBe(400);
        expect((await res.json()).issues).toBeDefined();
    });

    it('returns 409 with the current version', async () => {
        m.update.mockRejectedValue({ code: 'P2025' });
        m.findProfile.mockResolvedValue(row({ version: 4 }));

        const res = await call({ expectedVersion: 2, gallery: [] });

        const body = await res.json();

        expect(res.status).toBe(409);
        expect(body.error).toBe(API_ERRORS.SPELL_PROFILE_CONFLICT);
        expect(body.issues).toEqual({ currentVersion: 4 });
    });

    it('rejects a new gallery url from a foreign campaign', async () => {
        m.ownedPath.mockReturnValue(false);

        const res = await call({
            expectedVersion: 0,
            gallery: ['https://s/foreign.jpg'],
        });

        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe(API_ERRORS.WORLD_IMAGE_FOREIGN);
    });

    it('accepts a url already stored in the profile (copied)', async () => {
        m.ownedPath.mockReturnValue(false);
        m.findProfile.mockResolvedValue(
            row({ gallery: ['https://s/old.jpg'] })
        );
        m.update.mockResolvedValue(row({ version: 2 }));

        const res = await call({
            expectedVersion: 1,
            gallery: ['https://s/old.jpg'],
        });

        expect(res.status).toBe(200);
    });

    it('bumps contentVersion inside the save transaction for any campaign', async () => {
        m.update.mockResolvedValue(row({ version: 2 }));

        await call({ expectedVersion: 1, gallery: [] });

        expect(m.bump).toHaveBeenCalledWith(m.tx, 'c1');

        m.bump.mockClear();
        m.dm.mockResolvedValue({
            isDM: true,
            userId: 'u',
            campaign: { kind: 'template' },
        });

        await call({ expectedVersion: 1, gallery: [] });

        expect(m.bump).toHaveBeenCalledWith(m.tx, 'c1');
    });

    it('does not bump on a version conflict', async () => {
        m.update.mockRejectedValue({ code: 'P2025' });

        await call({ expectedVersion: 1, gallery: [] });

        expect(m.bump).not.toHaveBeenCalled();
    });

    it('a failing bump fails the request (the transaction rolls the save back)', async () => {
        m.update.mockResolvedValue(row({ version: 2 }));
        m.bump.mockRejectedValue(new Error('boom'));

        const res = await call({ expectedVersion: 1, gallery: [] }).catch(
            (e) => e
        );

        expect(res instanceof Error || (res as Response).status >= 500).toBe(
            true
        );
    });

    it('returns 400 profileTooLarge for an oversized lore', async () => {
        const big = {
            type: 'doc',
            content: [
                {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'x'.repeat(300 * 1024) }],
                },
            ],
        };

        const res = await call({ expectedVersion: 0, lore: big });

        expect(res.status).toBe(400);
        expect(JSON.stringify(await res.json())).toContain('profileTooLarge');
    });

    it('rejects a non-DM on GET', async () => {
        m.dm.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );

        expect((await getSpellProfileHandler('c1', 'u1')).status).toBe(403);
    });

    it('lets the DM read with canEdit', async () => {
        const res = await getSpellProfileHandler('c1', 'u1');

        expect(res.status).toBe(200);
        expect((await res.json()).canEdit).toBe(true);
    });
});

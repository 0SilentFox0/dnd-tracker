import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    findProfile: vi.fn(),
    createProfile: vi.fn(),
    update: vi.fn(),
    findCampaign: vi.fn(),
    findRelease: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        spellProfile: {
            findUnique: m.findProfile,
            create: m.createProfile,
            update: m.update,
        },
        campaign: { findUnique: m.findCampaign },
        spellProfileRelease: { findFirst: m.findRelease },
    },
}));

import {
    readSpellProfile,
    saveSpellProfile,
} from '@/lib/server/spells/profile-store';

const doc = (text: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const facts = { tags: [], fields: [], text: { type: 'doc', content: [] } };

const row = (over: Record<string, unknown> = {}) => ({
    lore: doc('lore'),
    facts,
    gallery: ['g1'],
    version: 1,
    ...over,
});

describe('spell profile store', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        m.findProfile.mockResolvedValue(null);
        m.findCampaign.mockResolvedValue({
            baseSourceId: null,
            baseVersion: null,
        });
    });

    it('returns an empty version-0 profile without creating a row', async () => {
        const p = await readSpellProfile('c1', 'u1');

        expect(p).toMatchObject({ spellId: 'u1', gallery: [], version: 0 });
        expect(m.createProfile).not.toHaveBeenCalled();
    });

    it('does not query releases for a regular campaign', async () => {
        await readSpellProfile('c1', 'u1');

        expect(m.findRelease).not.toHaveBeenCalled();
    });

    it('creates version 1 and reports a concurrent first save as null', async () => {
        m.createProfile.mockResolvedValueOnce(row({ version: 1 }));

        const saved = await saveSpellProfile('c1', 'u1', 0, {
            lore: doc('x') as never,
        });

        expect(saved?.version).toBe(1);

        m.createProfile.mockRejectedValueOnce({ code: 'P2002' });

        expect(await saveSpellProfile('c1', 'u1', 0, {})).toBeNull();
    });

    it('increments the version on a match and returns null on a stale one', async () => {
        m.update.mockResolvedValueOnce(row({ version: 2 }));

        const saved = await saveSpellProfile('c1', 'u1', 1, { gallery: [] });

        expect(saved?.version).toBe(2);
        expect(m.update).toHaveBeenCalledWith({
            where: {
                campaignId_spellId: { campaignId: 'c1', spellId: 'u1' },
                version: 1,
            },
            data: expect.objectContaining({ version: { increment: 1 } }),
        });

        m.update.mockRejectedValueOnce({ code: 'P2025' });

        expect(await saveSpellProfile('c1', 'u1', 1, {})).toBeNull();
    });

    it('scopes rows by campaign', async () => {
        await readSpellProfile('c2', 'u1');

        expect(m.findProfile).toHaveBeenCalledWith({
            where: { campaignId_spellId: { campaignId: 'c2', spellId: 'u1' } },
        });
    });

    describe('layered campaign', () => {
        beforeEach(() => {
            m.findCampaign.mockResolvedValue({
                baseSourceId: 't1',
                baseVersion: 3,
            });
            m.findRelease.mockResolvedValue(
                row({ lore: doc('base'), gallery: ['bg'] })
            );
        });

        it('reads the base row valid at baseVersion with version 0', async () => {
            const p = await readSpellProfile('c1', 'u1');

            expect(p).toMatchObject({ gallery: ['bg'], version: 0 });
            expect(m.findRelease).toHaveBeenCalledWith({
                where: {
                    sourceCampaignId: 't1',
                    spellId: 'u1',
                    validFrom: { lte: 3 },
                    OR: [{ validTo: null }, { validTo: { gt: 3 } }],
                },
            });
        });

        it('copies base lore on the first save so it is not lost', async () => {
            m.createProfile.mockImplementation(async ({ data }) => ({
                ...data,
                version: 1,
            }));

            const saved = await saveSpellProfile('c1', 'u1', 0, {
                gallery: ['new'],
            });

            expect(saved?.gallery).toEqual(['new']);
            expect(saved?.lore).toEqual(doc('base'));
        });

        it('prefers the local row once it exists', async () => {
            m.findProfile.mockResolvedValue(row({ gallery: ['local'] }));

            const p = await readSpellProfile('c1', 'u1');

            expect(p.gallery).toEqual(['local']);
            expect(m.findRelease).not.toHaveBeenCalled();
        });
    });
});

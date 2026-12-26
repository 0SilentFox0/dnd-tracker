import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from '@/lib/db';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import { parseProfile } from '@/systems/wfrp/rules/public';
import { WFRP_CONTENT_REFS } from '@/systems/wfrpcareers/server/content/refs';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';
import {
    listRaceProfiles,
    saveRaceProfile,
} from '@/systems/wfrpcreation/server/race-profile';

vi.mock('@/lib/cache/tags', () => ({
    invalidateReference: vi.fn(),
    ReferenceKind: { RACES: 'races' },
}));
vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: vi.fn(async (_id: string, cb: () => unknown) =>
        cb()
    ),
}));
vi.mock('@/lib/server/content/write-context', () => ({
    afterContentCommit: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        race: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
        career: { count: vi.fn() },
        feat: { count: vi.fn() },
    },
}));

const profile = (over: Partial<SpeciesProfile> = {}): SpeciesProfile => ({
    mods: {},
    move: 4,
    fate: 2,
    extraWounds: 0,
    talents: ['f1'],
    randomTalentCount: 1,
    randomTalents: [{ max: 100, featId: 'f2' }],
    careerTable: [{ max: 100, careerId: 'c1' }],
    ...over,
});

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.race.findFirst).mockResolvedValue({ id: 'r1' } as never);
    vi.mocked(prisma.career.count).mockResolvedValue(1);
    vi.mocked(prisma.feat.count).mockResolvedValue(2);
});

describe('saveRaceProfile', () => {
    it('updates the race profile column and returns the item', async () => {
        const p = profile();

        expect(await saveRaceProfile('camp', 'r1', p)).toEqual({
            raceId: 'r1',
            profile: p,
        });
        expect(prisma.race.findFirst).toHaveBeenCalledWith({
            where: { id: 'r1', campaignId: 'camp' },
            select: { id: true },
        });
        expect(prisma.race.update).toHaveBeenCalledWith({
            where: { id: 'r1' },
            data: { profile: p },
        });
    });

    it('404 for a race outside the campaign', async () => {
        vi.mocked(prisma.race.findFirst).mockResolvedValueOnce(null);
        await expect(
            saveRaceProfile('camp', 'r1', profile())
        ).rejects.toMatchObject({ status: 404 });
        expect(prisma.race.update).not.toHaveBeenCalled();
    });

    it('rejects a foreign career and a foreign feat', async () => {
        vi.mocked(prisma.career.count).mockResolvedValue(0);
        await expect(
            saveRaceProfile('camp', 'r1', profile())
        ).rejects.toMatchObject({
            status: 400,
            message: 'wfrpErrors.foreignCareer',
        });

        vi.mocked(prisma.career.count).mockResolvedValue(1);
        vi.mocked(prisma.feat.count).mockResolvedValue(1);
        await expect(
            saveRaceProfile('camp', 'r1', profile())
        ).rejects.toMatchObject({ status: 400, message: 'errors.foreignFeat' });
        expect(prisma.race.update).not.toHaveBeenCalled();
    });
});

describe('saveRaceProfile over the profile the editor saw', () => {
    const stored = (move: number) =>
        vi.mocked(prisma.race.findFirst).mockResolvedValue({
            id: 'r1',
            profile: profile({ move }),
        } as never);

    const base = { profile: fieldFingerprint(parseProfile(profile())) };

    it('refuses a profile changed elsewhere since', async () => {
        stored(6);

        await expect(
            saveRaceProfile('camp', 'r1', profile({ fate: 3 }), base)
        ).rejects.toMatchObject({ status: 409 });
        expect(prisma.race.update).not.toHaveBeenCalled();
    });

    it('writes over the profile it was made from', async () => {
        stored(4);

        await saveRaceProfile('camp', 'r1', profile({ fate: 3 }), base);

        expect(prisma.race.update).toHaveBeenCalledOnce();
    });
});

describe('listRaceProfiles', () => {
    it('scopes to the campaign, keeps what a row can give and skips rows without a profile', async () => {
        vi.mocked(prisma.race.findMany).mockResolvedValue([
            { id: 'a', profile: profile() },
            { id: 'b', profile: { move: 99 } },
            { id: 'c', profile: null },
        ] as never);

        const list = await listRaceProfiles('camp');

        expect(list.map((i) => i.raceId)).toEqual(['a', 'b']);
        expect(list[1].profile.move).toBe(4);
        expect(prisma.race.findMany).toHaveBeenCalledWith({
            where: { campaignId: 'camp' },
            select: { id: true, profile: true },
        });
    });
});

describe('WFRP_CONTENT_REFS', () => {
    const db = {
        race: prisma.race,
        career: { findMany: vi.fn(async () => []) },
        character: { findMany: vi.fn(async () => []) },
    } as never;

    const used = async (kind: string) =>
        WFRP_CONTENT_REFS.find((s) => s.kind === kind)!.referenced(db, 'camp');

    beforeEach(() =>
        vi
            .mocked(prisma.race.findMany)
            .mockResolvedValue([{ profile: profile() }] as never)
    );

    it('finds careers, talents and random talents', async () => {
        expect((await used('careers')).has('c1')).toBe(true);
        expect((await used('feats')).has('f1')).toBe(true);
        expect((await used('feats')).has('f2')).toBe(true);
    });

    it('false when nothing references the id', async () => {
        expect((await used('careers')).has('zz')).toBe(false);
        expect((await used('feats')).has('zz')).toBe(false);
    });
});

import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, PATCH } from '@/app/api/campaigns/[id]/rules/route';
import { prisma } from '@/lib/db';
import { fakeModule } from '@/lib/test/fake-modules';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { seedReadyMechanics } from '@/lib/utils/rules/mechanics/ready/seed';
import { seedReadyScales } from '@/lib/utils/rules/scales/ready/seed';
import { parseRules } from '@/lib/utils/rules/schema';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';

const RAW = { system: { key: 'homm' } };

const DEFAULT_RULES = seedReadyMechanics(
    RAW,
    seedReadyScales(RAW, defaultRulesFor({ key: 'homm' }))
);

fakeModule('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
}));
fakeModule('@/lib/db', () => {
    const counts = {
        character: { count: async () => 0 },
        unit: { count: async () => 0 },
    };

    const campaign = {
        update: vi.fn(async () => ({ contentVersion: 1 })),
        findUnique: vi.fn(),
    };

    return {
        prisma: {
            ...counts,
            campaign,
            $transaction: async (callback: (tx: object) => unknown) =>
                callback({
                    ...counts,
                    $queryRaw: async () => [{ id: 'c1' }],
                    campaign,
                    campaignRulesVersion: {
                        findFirst: async () => null,
                        findMany: async () => [],
                        create: async () => undefined,
                    },
                }),
        },
    };
});

const params = { params: Promise.resolve({ id: 'c1' }) };

const access = (isDM: boolean, rules: unknown = { system: { key: 'homm' } }) =>
    ({
        userId: 'u',
        isDM,
        campaign: {
            id: 'c1',
            maxLevel: 20,
            members: [],
            rules: parseRules(rules),
        },
    }) as never;

const stored = (rules: unknown) =>
    vi.mocked(prisma.campaign.findUnique).mockResolvedValue({ rules } as never);

const patch = (body: unknown) =>
    PATCH(
        new Request('http://x', {
            method: 'PATCH',
            body: JSON.stringify(body),
        }),
        params
    );

describe('campaign rules API', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access(false)
        );
        vi.mocked(apiAuth.requireDM).mockResolvedValue(access(true));
        stored({ system: { key: 'homm' } });
    });

    it('GET від гравця: 200 і типові правила для {}', async () => {
        const res = await GET(new Request('http://x'), params);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({
            ...DEFAULT_RULES,
            systemLocked: false,
            hasCharacters: false,
            composition: expect.any(Object),
        });
    });

    it('GET: кампанії немає — 404', async () => {
        vi.mocked(prisma.campaign.findUnique).mockResolvedValue(null);

        expect((await GET(new Request('http://x'), params)).status).toBe(404);
    });

    it('PATCH від гравця: 403 без запису', async () => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 }) as never
        );

        expect((await patch({ deathSaves: { enabled: true } })).status).toBe(
            403
        );
        expect(prisma.campaign.update).not.toHaveBeenCalled();
    });

    it('PATCH від ДМ зливає по секціях і пише патч поверх збереженого JSON', async () => {
        const res = await patch({ deathSaves: { unitsDieAtZero: false } });

        const { systemLocked, hasCharacters: _h, ...body } = await res.json();

        expect(res.status).toBe(200);
        expect(systemLocked).toBe(false);
        expect(body.deathSaves).toEqual({
            enabled: false,
            unitsDieAtZero: false,
        });
        expect(body.criticals).toEqual(DEFAULT_RULES.criticals);
        expect(prisma.campaign.update).toHaveBeenCalledWith({
            where: { id: 'c1' },
            data: {
                rules: {
                    deathSaves: { unitsDieAtZero: false },
                    system: DEFAULT_RULES.system,
                    // what reading added is stored with the first save
                    customMechanics: DEFAULT_RULES.customMechanics,
                    scales: DEFAULT_RULES.scales,
                },
            },
        });
    });

    it('PATCH одного поля секції не вмикає вимкнену', async () => {
        stored({
            system: { key: 'homm' },
            deathSaves: { enabled: false, unitsDieAtZero: true },
        });

        const res = await patch({ deathSaves: { unitsDieAtZero: false } });

        expect(res.status).toBe(200);
        expect((await res.json()).deathSaves).toEqual({
            enabled: false,
            unitsDieAtZero: false,
        });
    });

    it('PATCH з недопустимим значенням: 400 з issues', async () => {
        const res = await patch({ criticals: { critOn: 30 } });

        expect(res.status).toBe(400);
        expect(Array.isArray((await res.json()).issues)).toBe(true);
        expect(prisma.campaign.update).not.toHaveBeenCalled();
    });

    it('PATCH heroMin 20 при збереженому heroMax 16: 400 (refine на злитому значенні)', async () => {
        stored({
            system: { key: 'homm' },
            initiative: { heroMin: 10, heroMax: 16 },
        });

        const res = await patch({ initiative: { heroMin: 20 } });

        expect(res.status).toBe(400);
        expect((await res.json()).issues).toBeDefined();
        expect(prisma.campaign.update).not.toHaveBeenCalled();
    });
});

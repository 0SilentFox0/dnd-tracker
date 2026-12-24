import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeModule } from '@/lib/test/fake-modules';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

const h = (() => {
    const state = {
        row: null as {
            id: string;
            resources: unknown;
            experience: number;
            characteristics: unknown;
        } | null,
        logs: [] as unknown[],
    };

    return {
        state,
        access: vi.fn(),
        character: { findUnique: vi.fn(), update: vi.fn() },
        career: { findFirst: vi.fn() },
        characterLog: { createMany: vi.fn() },
        $queryRaw: vi.fn(),
    };
})();

fakeModule('@/lib/db', () => ({
    prisma: {
        ...h,
        $transaction: (fn: (db: typeof h) => Promise<unknown>) => fn(h),
    },
}));
fakeModule('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: h.access,
    requireDM: h.access,
}));

import { ContentError } from '@/lib/server/content/errors';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import {
    careerAdvanceOperation,
    careerRevertOperation,
    careerSetOperation,
    careerTrappingOperation,
} from '@/systems/wfrpcareers/server/operations/career';

type Run = (
    gate: unknown,
    input: unknown
) => Promise<{ characteristics: typeof DEFAULT_CHARACTERISTICS }>;

const setCareer = careerSetOperation.run as unknown as Run;

const advanceCareer = careerAdvanceOperation.run as unknown as Run;

const revertCareer = careerRevertOperation.run as unknown as Run;

const tickTrapping = careerTrappingOperation.run as unknown as Run;

const character = {
    id: 'hero',
    campaignId: 'camp',
    controlledBy: 'p1',
    status: 'active',
};

const gateOf = (rules = WFRP_RULES) => ({
    access: { userId: 'dm', isDM: true, campaign: { id: 'camp', rules } },
    character,
});

const rejects = (promise: Promise<unknown>, message: string, status: number) =>
    expect(promise).rejects.toSatisfy(
        (e) =>
            e instanceof ContentError &&
            e.message === message &&
            e.status === status
    );

const withCareer = (tier: number, ticks: string[]) => ({
    ...DEFAULT_CHARACTERISTICS,
    career: { careerId: 'c1', tier, ticks },
});

beforeEach(() => {
    vi.clearAllMocks();
    h.state.row = {
        id: 'hero',
        resources: {},
        experience: 0,
        characteristics: DEFAULT_CHARACTERISTICS,
    };
    h.state.logs = [];
    h.$queryRaw.mockImplementation(async () =>
        h.state.row ? [{ ...h.state.row }] : []
    );
    h.character.update.mockImplementation(
        async ({ data }: { data: { characteristics: unknown } }) => {
            if (h.state.row) h.state.row.characteristics = data.characteristics;
        }
    );
    h.characterLog.createMany.mockImplementation(
        async ({ data }: { data: unknown[] }) => {
            h.state.logs.push(...data);
        }
    );
    h.career.findFirst.mockResolvedValue({ id: 'c1', name: 'Soldier' });
});

describe('career-set', () => {
    it('assigns the career at tier 1 with no ticks and logs it', async () => {
        const result = await setCareer(gateOf(), { careerId: 'c1' });

        expect(result.characteristics.career).toEqual({
            careerId: 'c1',
            tier: 1,
            ticks: [],
        });
        expect(h.career.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({ where: { id: 'c1', campaignId: 'camp' } })
        );
        expect(h.state.logs).toEqual([
            expect.objectContaining({
                kind: 'career_set',
                data: { careerId: 'c1', name: 'Soldier' },
            }),
        ]);
    });

    it('unknown or foreign career: 404, nothing written', async () => {
        h.career.findFirst.mockResolvedValue(null);

        await rejects(
            setCareer(gateOf(), { careerId: 'x' }),
            WFRP_ERRORS.CAREER_NOT_FOUND,
            404
        );

        expect(h.character.update).not.toHaveBeenCalled();
    });

    it('non-wfrp: 409', async () => {
        await rejects(
            setCareer(gateOf(DEFAULT_RULES), { careerId: 'c1' }),
            WFRP_ERRORS.ADVANCE_NOT_SUPPORTED,
            409
        );
    });

    it('player gets 403 from the gate', async () => {
        h.access.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );
        h.character.findUnique.mockResolvedValue({
            ...character,
            inventory: [],
        });

        const res = await careerSetOperation.gate({
            campaignId: 'camp',
            characterId: 'hero',
        } as never);

        expect((res as NextResponse).status).toBe(403);
        expect(h.access).toHaveBeenCalledWith('camp', true);
    });
});

describe('career-advance', () => {
    it('without enough ticks: 409 with needed/have, force passes', async () => {
        h.state.row!.characteristics = withCareer(1, ['characteristic:ws']);

        await expect(advanceCareer(gateOf(), {})).rejects.toMatchObject({
            message: WFRP_ERRORS.CAREER_TICKS_MISSING,
            status: 409,
            issues: { needed: 10, have: 1 },
        });

        const result = await advanceCareer(gateOf(), { force: true });

        expect(result.characteristics.career).toMatchObject({
            careerId: 'c1',
            tier: 2,
            ticks: [],
        });
        expect(h.state.logs).toEqual([
            expect.objectContaining({
                kind: 'career_advance',
                data: { careerId: 'c1', tier: 2, forced: true },
            }),
        ]);
    });

    it('enough ticks advance without force', async () => {
        h.state.row!.characteristics = withCareer(
            1,
            Array.from({ length: 10 }, (_, i) => `skill:s${i}`)
        );

        expect(
            (await advanceCareer(gateOf(), {})).characteristics.career?.tier
        ).toBe(2);
    });

    it('no career and max tier are 409 even with force', async () => {
        await rejects(
            advanceCareer(gateOf(), { force: true }),
            WFRP_ERRORS.CAREER_NO_CAREER,
            409
        );

        h.state.row!.characteristics = withCareer(4, []);

        await rejects(
            advanceCareer(gateOf(), { force: true }),
            WFRP_ERRORS.CAREER_MAX_TIER,
            409
        );
    });

    it('non-wfrp: 409', async () => {
        await rejects(
            advanceCareer(gateOf(DEFAULT_RULES), {}),
            WFRP_ERRORS.ADVANCE_NOT_SUPPORTED,
            409
        );
    });
});

describe('career-trapping', () => {
    const tier = (trappings: string[]) => ({
        name: 'T',
        characteristics: [],
        skills: [],
        talents: [],
        trappings,
    });

    const hero = (ticks: string[]) => {
        h.state.row!.characteristics = withCareer(1, ticks);
        h.career.findFirst.mockResolvedValue({
            id: 'c1',
            name: 'Soldier',
            tiers: [tier(['Dagger']), tier(['Shield']), tier([]), tier([])],
        });
    };

    it('ticks a trapping of the next level and takes the tick off', async () => {
        hero([]);

        const on = await tickTrapping(gateOf(), { name: 'Shield' });

        expect(on.characteristics.career?.ticks).toEqual(['trapping:shield']);

        const off = await tickTrapping(gateOf(), {
            name: 'Shield',
            ticked: false,
        });

        expect(off.characteristics.career?.ticks).toEqual([]);
    });

    it('a refusal names the trapping, not the career', async () => {
        hero(['trapping:shield']);

        await rejects(
            tickTrapping(gateOf(), { name: 'Dagger' }),
            WFRP_ERRORS.CAREER_TRAPPING_NOT_LISTED,
            409
        );
        await rejects(
            tickTrapping(gateOf(), { name: 'Shield' }),
            WFRP_ERRORS.CAREER_TRAPPING_TICKED,
            409
        );
    });

    it('a deleted career is named as such', async () => {
        hero([]);
        h.career.findFirst.mockResolvedValue(null);

        await rejects(
            tickTrapping(gateOf(), { name: 'Shield' }),
            WFRP_ERRORS.CAREER_NOT_FOUND,
            404
        );
    });
});

describe('career-revert', () => {
    it('takes back a forced advance', async () => {
        h.state.row!.characteristics = withCareer(1, ['skill:a']);

        await advanceCareer(gateOf(), { force: true });

        const back = await revertCareer(gateOf(), {});

        expect(back.characteristics.career).toEqual({
            careerId: 'c1',
            tier: 1,
            ticks: ['skill:a'],
        });
    });

    it('a refusal speaks of the career change, not of a purchase', async () => {
        h.state.row!.characteristics = withCareer(1, []);

        await rejects(
            revertCareer(gateOf(), {}),
            WFRP_ERRORS.CAREER_NOTHING_TO_REVERT,
            409
        );

        await advanceCareer(gateOf(), { force: true });

        const c = h.state.row!.characteristics as typeof DEFAULT_CHARACTERISTICS;

        h.state.row!.characteristics = {
            ...c,
            ledger: [
                { id: 'l', at: 'x', kind: 'skill', key: 'k', from: 0, to: 5, cost: 10 },
            ],
        };

        await rejects(
            revertCareer(gateOf(), {}),
            WFRP_ERRORS.CAREER_REVERT_STALE,
            409
        );
    });
});

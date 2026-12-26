import '@/lib/test/install-systems';

vi.mock('@/lib/server/battles/record/participant-sources', () => ({
    assertJoinGuards: vi.fn(async () => undefined),
}));

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    fromCharacter: vi.fn(),
    fromUnit: vi.fn(),
    scale: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany: vi.fn(async () => [{ id: 'h1' }]) },
        unit: { findMany: vi.fn(async () => [{ id: 'u1' }]) },
    },
}));
vi.mock('@/lib/server/battles/mutations/start/start-build-context', () => ({
    buildCampaignContextForStart: vi.fn(async () => ({
        campaignContext: {},
        racesById: {},
    })),
}));
vi.mock('@/lib/server/battles/mutations/start/start-fair-scaling', () => ({
    scaleEnemiesForFairBattle: mocks.scale,
}));
vi.mock('@/lib/server/battles/participant/from-character', () => ({
    createBattleParticipantFromCharacter: mocks.fromCharacter,
}));
vi.mock('@/lib/utils/battle/participant', () => ({
    createBattleParticipantFromUnit: mocks.fromUnit,
}));

import { ParticipantSide } from '@/lib/constants/battle';
import { buildStartOrder } from '@/lib/server/battles/mutations/start/start-battle-handler';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const setup = [
    { id: 'h1', type: 'character' as const, side: ParticipantSide.ALLY },
    {
        id: 'u1',
        type: 'unit' as const,
        side: ParticipantSide.ENEMY,
        quantity: 1,
    },
];

describe('buildStartOrder: режим балансу', () => {
    beforeEach(() => {
        mocks.scale.mockReset();
        mocks.scale.mockImplementation(
            async (_c: string, _s: unknown, built: unknown) => built
        );
        mocks.fromCharacter.mockResolvedValue(makeParticipant({ id: 'h1' }));
        mocks.fromUnit.mockResolvedValue(
            makeParticipant({ id: 'w1', side: ParticipantSide.ENEMY })
        );
    });

    it('xp — без масштабування ворогів', async () => {
        await buildStartOrder('b1', 'c1', setup, null, {
            ...DEFAULT_RULES,
            encounters: { balance: 'xp', edition: '2014', autoXp: false },
        });

        expect(mocks.scale).not.toHaveBeenCalled();
    });

    it('fair — як раніше', async () => {
        await buildStartOrder('b1', 'c1', setup, null, DEFAULT_RULES);

        expect(mocks.scale).toHaveBeenCalledTimes(1);
    });
});

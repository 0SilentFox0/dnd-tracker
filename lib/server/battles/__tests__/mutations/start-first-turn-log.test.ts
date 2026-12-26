import '@/lib/test/install-systems';

vi.mock('@/lib/server/battles/record/participant-sources', () => ({
    assertJoinGuards: vi.fn(async () => undefined),
}));

import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fromCharacter: vi.fn() }));

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany: vi.fn(async () => [{ id: 'h1' }]) },
        unit: { findMany: vi.fn(async () => []) },
    },
}));
vi.mock('@/lib/server/battles/mutations/start/start-build-context', () => ({
    buildCampaignContextForStart: vi.fn(async () => ({
        campaignContext: {},
        racesById: {},
    })),
}));
vi.mock('@/lib/server/battles/mutations/start/start-fair-scaling', () => ({
    scaleEnemiesForFairBattle: vi.fn(
        async (_c: string, _s: unknown, built: unknown[]) => built
    ),
}));
vi.mock('@/lib/server/battles/participant/from-character', () => ({
    createBattleParticipantFromCharacter: mocks.fromCharacter,
}));
vi.mock('@/lib/utils/battle/turn/start/first-turn', () => ({
    fireFirstTurnMechanics: (order: unknown[]) => ({
        participants: order,
        messages: ['first-turn-line'],
    }),
}));

import { buildStartOrder } from '@/lib/server/battles/mutations/start/start-battle-handler';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

describe('start: the log of the first turn', () => {
    it('puts a turn-start mechanic under the turn-start heading', async () => {
        mocks.fromCharacter.mockResolvedValue(makeParticipant({ id: 'h1' }));

        const out = await buildStartOrder(
            'b1',
            'c1',
            [{ id: 'h1', type: 'character', side: 'ally' }] as never,
            null,
            DEFAULT_RULES
        );

        const logged = JSON.stringify(out.triggerLogEntries);

        expect(logged).toContain('battleLog.triggers.turnStart');
        expect(logged).not.toContain('battleLog.triggers.battleStart');
    });
});

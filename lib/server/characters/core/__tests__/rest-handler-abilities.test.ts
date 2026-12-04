import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const m = vi.hoisted(() => ({
    findMany: vi.fn(),
    update: vi.fn(),
    writeCharacterLog: vi.fn(),
    build: vi.fn(),
    hasRest: vi.fn(async () => true),
}));

const tx = {
    character: { update: m.update },
    $queryRaw: vi.fn(async () => []),
};

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany: m.findMany },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));
vi.mock('@/lib/server/characters/core/campaign-has-rest-abilities', () => ({
    campaignHasRestAbilities: m.hasRest,
}));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: vi.fn(),
}));
vi.mock('@/lib/server/characters/log', () => ({
    writeCharacterLog: m.writeCharacterLog,
}));
vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: m.build,
}));
vi.mock('@/lib/server/campaigns/game-clock', () => ({
    advanceGameClock: vi.fn(async () => 0),
    publishGameClock: vi.fn(),
    restMinutesOf: () => 0,
}));

const { restParty } = await import('../rest-handler');

const access = {
    userId: 'u',
    campaign: {
        id: 'camp',
        maxLevel: 20,
        rules: {
            ...DEFAULT_RULES,
            outOfCombat: { ...DEFAULT_RULES.outOfCombat, persistResources: true },
        },
    },
} as never;

const leader = resolved({
    trigger: { event: 'rest', kind: 'any' },
    effects: [{ kind: 'tempHp', amount: 7, target: 'allAllies' }],
});

describe('restParty rest abilities', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        m.hasRest.mockResolvedValue(true);
        m.findMany.mockResolvedValue([
            { id: 'c1', classes: [], resources: {}, characteristics: {} },
        ]);
        m.build.mockImplementation(async () => {
            const base = createMockParticipant();

            return {
                participant: {
                    ...base,
                    basicInfo: { ...base.basicInfo, sourceId: 'c1' },
                    battleData: { ...base.battleData, resolvedAbilities: [leader] },
                },
            };
        });
    });

    it('writes temp HP and logs restAbilities after a long rest', async () => {
        const out = await restParty(access, { kind: 'long', characterIds: ['c1'] });

        expect(out.characters[0].resources.tempHp).toBe(7);

        const [, rows] = m.writeCharacterLog.mock.calls[0];

        expect(rows[0].data.restAbilities).toEqual([
            expect.objectContaining({ targetId: 'c1', tempHp: 7 }),
        ]);
    });

    it('does not build participants when the rest is closed', async () => {
        const out = await restParty(access, { kind: 'close', characterIds: ['c1'] });

        expect(m.build).not.toHaveBeenCalled();
        expect(out.characters[0].resources.tempHp).toBeUndefined();
    });

    it('does not build participants when no rest ability exists in the campaign', async () => {
        m.hasRest.mockResolvedValue(false);

        const out = await restParty(access, { kind: 'long', characterIds: ['c1'] });

        expect(m.build).not.toHaveBeenCalled();
        expect(out.characters[0].resources.tempHp).toBeUndefined();
    });
});

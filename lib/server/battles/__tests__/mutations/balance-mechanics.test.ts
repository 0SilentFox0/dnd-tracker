import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const mocks = vi.hoisted(() => ({
    fromCharacter: vi.fn(),
    heroPower: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        character: {
            findMany: vi.fn(async () => [{ id: 'h1', race: '' }]),
        },
    },
}));
vi.mock('@/lib/server/battles/participant/from-character', () => ({
    createBattleParticipantFromCharacter: mocks.fromCharacter,
}));
vi.mock('@/lib/server/battles/balance/unit-library', () => ({
    loadUnitLibraryStats: vi.fn(async () => []),
}));
vi.mock('@/lib/server/battles/mutations/start/start-build-context', () => ({
    buildCampaignContextForStart: vi.fn(async () => ({
        campaignContext: { rules: mechanicRules },
    })),
}));
vi.mock('@/lib/server/systems/lookup', () => ({
    systemServerOf: () => ({ balance: { heroPower: mocks.heroPower } }),
}));

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { loadCharacterBalanceStats } from '@/lib/server/battles/balance/character-stats';
import { scaleEnemiesForFairBattle } from '@/lib/server/battles/mutations/start/start-fair-scaling';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';

const mechanicRules = {
    ...DEFAULT_RULES,
    customMechanics: { list: [{ id: 'tough' }] },
} as unknown as Ruleset;

/** A builder where the passive mechanic adds 5 max HP */
const hero = (rules: Ruleset) =>
    makeParticipant({
        id: 'h1',
        maxHp: rules.customMechanics.list.length ? 25 : 20,
    });

const countedHp = () =>
    mocks.heroPower.mock.calls.map(([a]) => a.built.combatStats.maxHp);

beforeEach(() => {
    mocks.fromCharacter.mockImplementation(
        async (...args: unknown[]) =>
            hero((args[4] as { rules: Ruleset }).rules)
    );
    mocks.heroPower.mockReset();
    mocks.heroPower.mockReturnValue({ stats: { dpr: 5, hp: 20 } });
});

describe('a passive mechanic of heroes and the difficulty', () => {
    it('does not count in the hint', async () => {
        await loadCharacterBalanceStats('c1', undefined, mechanicRules);

        expect(countedHp()).toEqual([20]);
    });

    it('does not count at the start, and stays on the fighter', async () => {
        const result = await scaleEnemiesForFairBattle(
            'c1',
            [
                {
                    type: ParticipantSourceType.CHARACTER,
                    character: { id: 'h1', race: '' } as never,
                    side: ParticipantSide.ALLY,
                },
                {
                    type: ParticipantSourceType.UNIT,
                    unit: { id: 'u1' },
                    side: ParticipantSide.ENEMY,
                },
            ],
            [hero(mechanicRules), makeParticipant({ id: 'w1' })],
            { rules: mechanicRules } as CampaignSpellContext,
            mechanicRules
        );

        expect(countedHp()).toEqual([20]);
        expect(result[0].combatStats.maxHp).toBe(25);
    });
});

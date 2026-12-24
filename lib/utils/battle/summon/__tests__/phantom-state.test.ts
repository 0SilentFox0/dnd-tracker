import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyAbilitySummons } from '@/lib/utils/battle/summon/ability-summons';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { MORALE } from '@/systems/morale/rules/participant-ext';
import type { BattleParticipant } from '@/types/battle';

const source = makeParticipant({ id: 'knight', side: ParticipantSide.ENEMY });

const phantomOf = async (
    knight: BattleParticipant
): Promise<BattleParticipant | undefined> => {
    const mage = makeParticipant({ id: 'mage', side: ParticipantSide.ALLY });

    const { order } = await applyAbilitySummons(
        [
            {
                ownerId: 'mage',
                cloneOf: 'knight',
                count: 1,
                spellId: 'sp',
                castId: 'c1',
            },
        ],
        [mage, knight],
        {
            campaignId: 'c1',
            battleId: 'b1',
            rng: () => 0,
            rules: DEFAULT_RULES,
            deps: { loadPool: async () => ({ units: [], races: [] }) },
        }
    );

    return order.find((p) => p.basicInfo.id.startsWith('phantom:'));
};

describe('phantom clone does not inherit the source system state', () => {
    it('drops the slot and the dying flag', async () => {
        const phantom = await phantomOf({
            ...source,
            battleData: {
                ...source.battleData,
                system: {
                    key: 'd20',
                    data: { inspiration: true, attackedWithLight: true },
                },
                dying: true as const,
            },
        });

        expect(phantom).toBeDefined();
        expect(phantom?.battleData.system).toBeUndefined();
        expect(phantom?.battleData.dying).toBeUndefined();
    });

    it('keeps the module values that used to be combat stats', async () => {
        const phantom = await phantomOf(
            MORALE.with(
                {
                    ...source,
                    battleData: {
                        ...source.battleData,
                        system: { key: 'd20', data: { inspiration: true } },
                    },
                },
                { cap: 2, value: -1 }
            )
        );

        expect(phantom?.battleData.system).toEqual({
            key: 'd20',
            data: { ext: { morale: { value: -1 } } },
        });
    });
});

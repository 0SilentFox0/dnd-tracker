import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import type { InlineSummon } from '@/lib/utils/abilities/engine/core/types';
import { buildInlineSummon } from '@/lib/utils/battle/summon/inline-summon';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { BattleParticipant } from '@/types/battle';

const mechanic = (appliesTo: CustomMechanic['appliesTo']): CustomMechanic => ({
    id: appliesTo,
    name: appliesTo,
    enabled: true,
    appliesTo,
    ability: {
        id: appliesTo,
        name: appliesTo,
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'note', text: appliesTo }],
    },
});

const rules = {
    ...DEFAULT_RULES,
    customMechanics: {
        list: [mechanic('all'), mechanic('heroes'), mechanic('units')],
    },
};

const owner = {
    basicInfo: { id: 'hero', side: 'ally', controlledBy: 'u' },
} as unknown as BattleParticipant;

const mechanicsOfSummon = async (inline: InlineSummon) => {
    const built = await buildInlineSummon({
        req: { ownerId: 'hero', count: 1, spellId: 's', inline },
        owner,
        order: [],
        number: 1,
        opts: { campaignId: 'c', battleId: 'b', rules },
    });

    return built.battleData.resolvedAbilities
        .filter((a) => a.source.type === 'mechanic')
        .map((a) => a.source.id);
};

const creature: InlineSummon = {
    name: 'Wolf',
    size: 'medium',
    ac: 12,
    hp: 11,
};

describe('mechanics on a creature summoned without a unit record', () => {
    it('gets the mechanics of everyone and of units', async () => {
        expect(await mechanicsOfSummon(creature)).toEqual(['all', 'units']);
    });

    it('gives none to an object, which is not a creature', async () => {
        expect(await mechanicsOfSummon({ ...creature, hp: null })).toEqual([]);
    });
});

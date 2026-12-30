import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { openBattle } from '@/lib/utils/battle/turn/start/open-battle';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';

const base = createMockParticipant();

const fighter = (id: string, dexterity: number) =>
    createMockParticipant({
        basicInfo: { ...base.basicInfo, id, sourceId: id },
        abilities: {
            ...base.abilities,
            initiative: dexterity,
            baseInitiative: dexterity,
            dexterity,
            modifiers: {
                ...base.abilities.modifiers,
                dexterity: Math.floor((dexterity - 10) / 2),
            },
        },
    });

const RULES: Ruleset = {
    ...DEFAULT_RULES,
    initiative: { ...DEFAULT_RULES.initiative, mode: 'roll' },
};

describe('openBattle', () => {
    afterEach(() => vi.restoreAllMocks());

    it('orders the field by the rolls of the seed', () => {
        const rng = mulberry32(7);

        vi.spyOn(Math, 'random').mockImplementation(rng);

        const { order } = openBattle(
            [
                fighter('a', 10),
                fighter('b', 16),
                fighter('c', 12),
                fighter('d', 14),
            ],
            { rng, map: null, rules: RULES }
        );

        expect(
            order.map((p) => [p.basicInfo.id, p.abilities.initiative])
        ).toEqual([
            ['c', 21],
            ['d', 16],
            ['b', 5],
            ['a', 1],
        ]);
    });
});

import { describe, expect, it } from 'vitest';

import { applyBattleResult, applyCharacterResources } from '../battle';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const BARE = { ...DEFAULT_RULES, system: { key: 'd20' } };

const hero = (tempHp: number) => {
    const p = createMockParticipant();

    return { ...p, combatStats: { ...p.combatStats, tempHp } };
};

describe('temporary hit points between the sheet and a battle', () => {
    it('d20 and the bare base carry them both ways', () => {
        for (const rules of [DEFAULT_RULES, BARE]) {
            expect(applyBattleResult({}, hero(4), rules).tempHp).toBe(4);
            expect(
                applyCharacterResources(
                    hero(0),
                    { resources: { tempHp: 4 }, inspiration: null },
                    rules
                ).combatStats.tempHp
            ).toBe(4);
        }
    });

    it('a base without them neither stores nor reads any', () => {
        expect(
            applyBattleResult({}, hero(4), WFRP_RULES).tempHp
        ).toBeUndefined();
        expect(
            applyCharacterResources(
                hero(0),
                { resources: { tempHp: 4 }, inspiration: null },
                WFRP_RULES
            ).combatStats.tempHp
        ).toBe(0);
    });
});

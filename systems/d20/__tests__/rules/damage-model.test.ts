import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { damageModelStamp } from '@/lib/utils/battle/participant/sources/damage-model';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';
import {
    D20_DAMAGE_MODEL,
    isClassModeHero,
    isFiveE,
} from '@/systems/d20/rules/damage/model';
import type { BattleParticipant } from '@/types/battle';

const tagged = (sourceType: string): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, sourceType },
        abilities: { ...p.abilities, damageModel: D20_DAMAGE_MODEL },
    } as BattleParticipant;
};

const rulesOf = (key: string) =>
    ({ ...defaultRulesFor({ key }), system: { key } }) as Ruleset;

describe('d20 damage model', () => {
    it('tags with 5e and isFiveE reads the same tag', () => {
        expect(D20_DAMAGE_MODEL).toBe('5e');
        expect(isFiveE(tagged('character'))).toBe(true);
        expect(isFiveE(createMockParticipant())).toBe(false);
    });

    it('class-mode marker: a 5e character, not a 5e monster', () => {
        expect(isClassModeHero(tagged('character'))).toBe(true);
        expect(isClassModeHero(tagged('unit'))).toBe(false);
        expect(isClassModeHero(createMockParticipant())).toBe(false);
    });

    it('stamps the tag for 5e-family presets and nothing for wfrp', () => {
        for (const key of ['dnd5e', 'homm'])
            expect(damageModelStamp(rulesOf(key))).toEqual({
                damageModel: '5e',
            });

        for (const key of ['wfrp'])
            expect(damageModelStamp(rulesOf(key))).toEqual({});
    });
});

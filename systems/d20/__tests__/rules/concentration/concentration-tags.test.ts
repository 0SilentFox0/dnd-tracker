import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { saveRollMode } from '@/systems/d20/rules/saves/roll-save';
import type { BattleParticipant } from '@/types/battle';

const flagged = (effect: StaticEffect): BattleParticipant => {
    const p = makeParticipant({ id: 't' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [makeEffect('e', { abilityEffects: [effect] })],
        },
    };
};

const mode = (
    t: BattleParticipant,
    source?: { tags: ('concentration' | 'breath')[] }
) =>
    saveRollMode(t, 'constitution', [t], {
        source: source && {
            creatureType: undefined,
            conditions: [],
            ...source,
        },
    }).mode;

describe('concentration save tag', () => {
    const tagged = flagged({
        kind: 'flag',
        flag: 'saveDisadvantage',
        abilities: ['constitution'],
        vsTags: ['concentration'],
    });

    it('vsTags concentration gives disadvantage on the concentration check', () => {
        expect(mode(tagged, { tags: ['concentration'] })).toBe('disadvantage');
    });

    it('does not touch an ordinary Con save', () => {
        expect(mode(tagged)).toBe('normal');
    });

    it('without vsTags it applies to both', () => {
        const plain = flagged({
            kind: 'flag',
            flag: 'saveDisadvantage',
            abilities: ['constitution'],
        });

        expect(mode(plain)).toBe('disadvantage');
        expect(mode(plain, { tags: ['concentration'] })).toBe('disadvantage');
    });

    it('saveAdvantage vsTags concentration gives advantage', () => {
        const adv = flagged({
            kind: 'flag',
            flag: 'saveAdvantage',
            abilities: ['constitution'],
            vsTags: ['concentration'],
        });

        expect(mode(adv, { tags: ['concentration'] })).toBe('advantage');
        expect(mode(adv)).toBe('normal');
    });
});

import { describe, expect, it } from 'vitest';

import { failedCureSaves } from '../cure-save';

import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

describe('failedCureSaves', () => {
    it('a cure of a spell effect gets the advantage against spells', () => {
        const base = makeParticipant({ id: 't' });

        const p = {
            ...base,
            battleData: {
                ...base.battleData,
                activeEffects: [
                    makeEffect('curse', {
                        cureSave: { ability: 'wisdom', dc: 14 },
                        saveEnds: {
                            ability: 'wisdom',
                            dc: 14,
                            vsSpell: true,
                        },
                    }),
                    makeEffect('ward', {
                        abilityEffects: [
                            {
                                kind: 'flag',
                                flag: 'saveAdvantage',
                                abilities: 'all',
                                vsSpells: true,
                            },
                        ],
                    }),
                ],
            },
        };

        const { kept } = failedCureSaves(
            p,
            {
                participants: [p],
                ctx: { round: 1, rng: seq(0.1, 0.9), rules: DEFAULT_RULES },
            },
            (e) => !!e.cureSave
        );

        expect([...kept]).toEqual([]);
    });
});

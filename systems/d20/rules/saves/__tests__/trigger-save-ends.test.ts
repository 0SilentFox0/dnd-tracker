import { describe, expect, it } from 'vitest';

import { rollEffectEnds, rollSaveEnds } from '../save-ends';

import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const WIN = () => 0.99;

const bearer = (): BattleParticipant => {
    const p = makeParticipant({ id: 'bearer' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('dom', {
                    type: 'condition',
                    effects: [{ type: 'charmed', value: 1 }],
                    saveEnds: { ability: 'wisdom', dc: 10, when: 'trigger' },
                    source: { participantId: 'src', name: 'src' },
                }),
            ],
        },
    };
};

describe('saveEnds.when trigger', () => {
    it('no save is rolled at turn end', () => {
        const p = bearer();

        const r = rollSaveEnds(p, [p], DEFAULT_RULES, WIN, 3);

        expect(r.results).toEqual([]);
        expect(r.participant.battleData.activeEffects).toHaveLength(1);
    });

    it('the damage-triggered roll still ends the effect', () => {
        const p = bearer();

        const r = rollEffectEnds(p, 'dom', [p], DEFAULT_RULES, WIN, 3);

        expect(r.success).toBe(true);
        expect(r.participant.battleData.activeEffects).toHaveLength(0);
    });
});

import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import type { BattleParticipant } from '@/types/battle';

const map = { cols: 10, rows: 5, background: null, opacity: 0.3 };

const at = (p: BattleParticipant, x: number, y: number): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, speed: 30 },
    battleData: { ...p.battleData, position: { x, y } },
});

const forcedHero = (action: 'approach' | 'flee') => {
    const h = at(hero, 4, 2);

    return [
        {
            ...h,
            battleData: {
                ...h.battleData,
                forcedAction: { action, sourceId: 'gob' },
            },
        },
        at(goblin, 8, 2),
    ];
};

const ctxFor = (ps: BattleParticipant[]) => {
    const base = context({ participants: ps });

    return { ...base, meta: { ...base.meta, map } };
};

describe('move under forced direction', () => {
    it('flee rejects a step toward the source with 422 text', () => {
        const ctx = ctxFor(forcedHero('flee'));

        expect(() =>
            moveMutation(ctx, { participantId: 'hero', to: { x: 5, y: 2 } })
        ).toThrow(API_ERRORS.BATTLE_FORCED_FLEE);
        expect(() =>
            moveMutation(ctx, { participantId: 'hero', to: { x: 3, y: 2 } })
        ).not.toThrow();
    });

    it('approach rejects a step away from the source', () => {
        const ctx = ctxFor(forcedHero('approach'));

        expect(() =>
            moveMutation(ctx, { participantId: 'hero', to: { x: 3, y: 2 } })
        ).toThrow(API_ERRORS.BATTLE_FORCED_APPROACH);
    });
});

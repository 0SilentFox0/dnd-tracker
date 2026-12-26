import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import type { offMapOf } from '@/lib/utils/battle/participant/presence/off-map';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
};

const walker = (
    offMap?: NonNullable<ReturnType<typeof offMapOf>>
): BattleParticipant => ({
    ...hero,
    combatStats: { ...hero.combatStats, speed: 30 },
    battleData: {
        ...hero.battleData,
        position: { x: 0, y: 0 },
        activeEffects: offMap ? [makeEffect('away', { offMap })] : [],
    },
});

const ctx = (p: BattleParticipant) => {
    const base = context({
        participants: [
            p,
            { ...goblin, battleData: { ...goblin.battleData, position: { x: 9, y: 4 } } },
        ],
    });

    return { ...base, meta: { ...base.meta, map } };
};

describe('walking while off the map', () => {
    it.each([
        ['banish', { mode: 'banish' as const }],
        ['engulfed', { mode: 'engulfed' as const, hostId: 'gob' }],
    ])('a %s creature cannot walk', (_name, offMap) => {
        expect(() =>
            moveMutation(ctx(walker(offMap)), {
                participantId: 'hero',
                to: { x: 2, y: 0 },
            })
        ).toThrow(expect.objectContaining({ message: REJECT.moverOffMap }));
    });

    it('an ethereal creature still walks', () => {
        const out = moveMutation(ctx(walker({ mode: 'ethereal' })), {
            participantId: 'hero',
            to: { x: 2, y: 0 },
        });

        expect(out.participants[0].battleData.position).toEqual({ x: 2, y: 0 });
    });
});

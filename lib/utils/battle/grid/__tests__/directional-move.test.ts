import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import type { ForcedActionKind } from '@/lib/utils/abilities/schema/kinds';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { directionalMoveBlock } from '@/lib/utils/battle/grid/movement/move-block';
import type { BattleParticipant } from '@/types/battle';

const map = testMap();

const setup = (action: ForcedActionKind, sourceDead = false) => {
    const source = placed('src', {
        side: ParticipantSide.ALLY,
        at: { x: 8, y: 2 },
    });

    const mover = placed('m', { at: { x: 4, y: 2 } });

    const forced: BattleParticipant = {
        ...mover,
        battleData: {
            ...mover.battleData,
            forcedAction: { action, sourceId: 'src' },
        },
    };

    const src = sourceDead
        ? { ...source, combatStats: { ...source.combatStats, status: 'dead' } }
        : source;

    return { ps: [src, forced] as BattleParticipant[], mover: forced };
};

describe('directionalMoveBlock', () => {
    it('approach blocks stepping away only', () => {
        const { ps, mover } = setup('approach');

        expect(directionalMoveBlock(map, ps, mover, { x: 3, y: 2 }, 5)).toBe(
            'forcedApproach'
        );
        expect(
            directionalMoveBlock(map, ps, mover, { x: 5, y: 2 }, 5)
        ).toBeNull();
    });

    it('flee blocks stepping closer only', () => {
        const { ps, mover } = setup('flee');

        expect(directionalMoveBlock(map, ps, mover, { x: 5, y: 2 }, 5)).toBe(
            'forcedFlee'
        );
        expect(
            directionalMoveBlock(map, ps, mover, { x: 3, y: 2 }, 5)
        ).toBeNull();
    });

    it('dead source does not block', () => {
        const { ps, mover } = setup('flee', true);

        expect(
            directionalMoveBlock(map, ps, mover, { x: 5, y: 2 }, 5)
        ).toBeNull();
    });

    it('no map means no block', () => {
        const { ps, mover } = setup('flee');

        expect(
            directionalMoveBlock(null, ps, mover, { x: 5, y: 2 }, 5)
        ).toBeNull();
    });
});

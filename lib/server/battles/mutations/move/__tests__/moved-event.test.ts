import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from '../../../__tests__/mutations/fixtures';
import { moveMutation } from '../move-mutation';

import { courageIn, withCourage } from '@/lib/test/courage';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
};

const watcher = resolved({
    trigger: { event: 'moved', cause: 'voluntary' },
    effects: [{ kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 }],
});

const placed = (
    p: BattleParticipant,
    position: GridPoint,
    abilities = false
): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, speed: 30 },
    battleData: {
        ...p.battleData,
        position,
        ...(abilities && { resolvedAbilities: [watcher] }),
    },
});

const ctx = () => {
    const base = context({
        participants: [
            withCourage(placed(hero, { x: 0, y: 0 }, true), 0),
            placed(goblin, { x: 9, y: 4 }),
        ],
    });

    return { ...base, meta: { ...base.meta, map } };
};

const morale = (ps: BattleParticipant[]) =>
    courageIn(ps.find((p) => p.basicInfo.id === 'hero'));

describe('moved event on a walk', () => {
    it('fires moved forced=false exactly once', () => {
        const out = moveMutation(ctx(), {
            participantId: 'hero',
            to: { x: 3, y: 2 },
        });

        expect(morale(out.participants)).toBe(1);
    });

    it('does not fire when the position is unchanged', () => {
        const out = moveMutation(
            { ...ctx(), isDM: true },
            { participantId: 'hero', to: { x: 0, y: 0 }, free: true }
        );

        expect(morale(out.participants)).toBe(0);
    });
});

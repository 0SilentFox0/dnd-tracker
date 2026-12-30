import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { critPendingOf } from '@/lib/utils/battle/crit-choice/pending';
import { duel, duelist } from '@/lib/workers/battle-sim/__tests__/fixtures';
import { playBattle, Table } from '@/lib/workers/battle-sim/table';
import { HELD_DIE_EFFECT } from '@/systems/d20/rules/rider/held';

// an armour class most swings miss, and a die big enough to be offered on each
const foe = () => {
    const p = duelist('b', ParticipantSide.ENEMY);

    return { ...p, combatStats: { ...p.combatStats, armorClass: 25 } };
};

const holder = () => {
    const p = duelist('a', ParticipantSide.ALLY);

    const die = makeEffect('insp', {
        duration: 100,
        effects: [{ type: HELD_DIE_EFFECT, value: 20 }],
    });

    return { ...p, battleData: { ...p.battleData, activeEffects: [die] } };
};

describe('a simulated battle of a hero with a held die', () => {
    it('leaves the die unspent and keeps the miss', async () => {
        const offers = vi.fn();

        const { apply } = Table.prototype;

        const spy = vi
            .spyOn(Table.prototype, 'apply')
            .mockImplementation(async function (this: Table, mutate) {
                const done = await apply.call(this, mutate);

                if (critPendingOf(this.ctx.scene.pendingChoice)) offers();

                return done;
            });

        const offered = duel({ fighters: [holder(), foe()] });

        const plain = duel({
            fighters: [duelist('a', ParticipantSide.ALLY), foe()],
        });

        for (let seed = 0; seed < 4; seed++) {
            const battle = await playBattle(offered, [], seed);

            expect(battle.dropped).toBeUndefined();
            expect(battle).toEqual(await playBattle(plain, [], seed));
        }

        expect(offers).toHaveBeenCalled();

        spy.mockRestore();
    });
});

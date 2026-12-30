import { describe, expect, it } from 'vitest';

import { duel, duelist } from './fixtures';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { iterationLimit, playBattle } from '@/lib/workers/battle-sim/table';

const hasty = () => {
    const p = duelist('a', ParticipantSide.ALLY, { hp: 60 });

    const extra = resolved(
        {
            id: 'quick',
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'actionsPerTurn',
                    flat: 2,
                } as AnyEffect,
            ],
        },
        { id: 'quick' }
    );

    return {
        ...p,
        battleData: { ...p.battleData, resolvedAbilities: [extra] },
    };
};

describe('playBattle', () => {
    it('plays the same battle for the same seed', async () => {
        const first = await playBattle(duel(), [], 5);

        expect(await playBattle(duel(), [], 5)).toEqual(first);
        expect(first.finished).toBe(true);
    });

    it('never cuts a battle of the largest size before the round limit', () => {
        const fighters = SIM_LIMITS.heroes + SIM_LIMITS.enemies;

        expect(iterationLimit(fighters)).toBeGreaterThan(
            fighters * SIM_LIMITS.rounds * (SIM_LIMITS.turnSteps + 1)
        );
    });

    it('gives Math.random and Date.now back', async () => {
        const { random } = Math;

        const { now } = Date;

        await playBattle(duel(), [], 1);

        expect(Math.random).toBe(random);
        expect(Date.now).toBe(now);
    });

    it('passes the turn of a fighter with nothing to do', async () => {
        const idle = duel({
            fighters: [
                duelist('a', ParticipantSide.ALLY, { attacks: [] }),
                duelist('b', ParticipantSide.ENEMY),
            ],
        });

        const battle = await playBattle(idle, [], 3);

        expect(battle).toMatchObject({ finished: true, won: false });
        expect(battle.heroes[0].damage).toBe(0);
    });

    it('stops after the last round', async () => {
        const stalemate = duel({
            fighters: [
                duelist('a', ParticipantSide.ALLY, { attacks: [] }),
                duelist('b', ParticipantSide.ENEMY, { attacks: [] }),
            ],
        });

        expect(await playBattle(stalemate, [], 3)).toMatchObject({
            finished: false,
            won: false,
            rounds: SIM_LIMITS.rounds,
        });
    });

    it('ends sooner with three actions a turn', async () => {
        const enemy = duelist('b', ParticipantSide.ENEMY, { hp: 60 });

        const plain = duel({
            fighters: [duelist('a', ParticipantSide.ALLY, { hp: 60 }), enemy],
        });

        const quick = duel({ fighters: [hasty(), enemy] });

        let slow = 0;

        let fast = 0;

        for (let seed = 0; seed < 20; seed++) {
            slow += (await playBattle(plain, [], seed)).rounds;
            fast += (await playBattle(quick, [], seed)).rounds;
        }

        expect(fast).toBeLessThan(slow);
    });
});

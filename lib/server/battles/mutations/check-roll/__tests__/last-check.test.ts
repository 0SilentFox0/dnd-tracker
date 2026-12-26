import { describe, expect, it } from 'vitest';

import { creature, world } from './world';

import '@/lib/test/install-systems';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';

const turn = { over: { success: [{ kind: 'extraTurn' }], failure: [] } };

const roll = async (over: Record<string, unknown>, die: number[]) => {
    const w = world([
        creature('hero', { player: 'u' }, { checks: ['c1'], ...{ over } }),
    ]);

    await w.roll([['hero', 'c1', die]], 'u');

    return w.get('hero');
};

describe('lastCheck of a check roll', () => {
    it('records the die and what happened', async () => {
        const hero = await roll(turn.over, [9]);

        expect(hero.battleData.lastCheck).toMatchObject({
            sides: 10,
            die: 9,
            bonus: 2,
            atLeast: 11,
            outcome: 'extraTurn',
        });
    });

    it('says none when nothing happened', async () => {
        const hero = await roll(turn.over, [2]);

        expect(hero.battleData.lastCheck?.outcome).toBe('none');
    });

    it.each([
        ['a check that gives or takes no turn', {}, [5]],
        ['two dice', { ...turn.over, dice: '2d6' }, [5, 5]],
    ])('is not written for %s', async (_name, over, die) => {
        expect((await roll(over, die)).battleData.lastCheck).toBeUndefined();
    });

    it('is state, so the snapshot of the participant stays', async () => {
        const hero = await roll(turn.over, [9]);

        const { lastCheck: _last, ...battleData } = hero.battleData;

        const place = { orderIndex: 0, isPending: false };

        expect(splitParticipant(hero, place).snapshotHash).toBe(
            splitParticipant({ ...hero, battleData }, place).snapshotHash
        );
    });
});

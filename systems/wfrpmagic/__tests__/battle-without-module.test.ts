import { describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { Arena } from '@/systems/wfrp/__tests__/golden/arena';
import {
    attackId,
    fighter,
    MAGE,
    nextRound,
    unit,
} from '@/systems/wfrp/__tests__/golden/fighters';
import { memoryDb } from '@/systems/wfrp/__tests__/golden/memory-db';
import { magicState } from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

vi.mock('next/cache', () => ({ unstable_cache: <T>(load: T) => load }));

const db = memoryDb();

fakeModule('@/lib/db', () => ({ prisma: db }));

const canon = 'canon5e';

/** The two ways a battle stores what the mage has banked */
const STORED = [
    ['flat, from before the module', { channelledSl: 4, channelledNow: true }],
    [
        'in ext',
        { ext: { wfrpmagic: { channelledSl: 4, channelledNow: true } } },
    ],
] as const;

const banked = (p: BattleParticipant, data: object): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        system: {
            key: 'wfrp',
            data: { ...(p.battleData.system?.data as object), ...data },
        },
    },
});

const arenaOf = async (data: object, modules: string[]) => {
    const arena = new Arena(canon, [
        banked(await fighter(canon, 'mage', MAGE), data),
        await unit(canon, 'brute', 'Scarred Brute'),
    ]);

    const { meta } = arena.ctx;

    arena.ctx = {
        ...arena.ctx,
        meta: {
            ...meta,
            rules: { ...meta.rules, system: { key: 'wfrp', modules } },
        },
    };

    return arena;
};

const refusals = (arena: Arena) =>
    arena.steps.flatMap((s) => (s as { refused?: string }).refused ?? []);

describe.each(STORED)('a battle without wfrpmagic, the pool is %s', (_, data) => {
    it('is fought to the next round, and the pool waits for the module', async () => {
        const arena = await arenaOf(data, ['-wfrpmagic']);

        expect(ruleSystemOf(arena.ctx.meta.rules).magic.tested).toBeUndefined();

        await arena.attack('mage', {
            targetId: 'brute',
            attackId: attackId(arena, 'mage'),
            d20Roll: 11,
        });
        await arena.endTurn();
        await arena.attack('brute', {
            targetId: 'mage',
            attackId: attackId(arena, 'brute'),
            d20Roll: 11,
        });
        await arena.endTurn();

        expect(refusals(arena)).toEqual([]);
        expect(arena.ctx.scene.round).toBe(2);
        expect(magicState(arena.of('mage'))).toMatchObject({ channelledSl: 4 });

        await arena.act('channel', 'mage', { roll: 21 });

        expect(refusals(arena)).toEqual(['unsupported']);
    });

    it('with the module the same pool answers for its upkeep', async () => {
        const arena = await arenaOf(data, []);

        await nextRound(arena);
        await nextRound(arena);

        expect(refusals(arena)).toEqual([]);
        expect(magicState(arena.of('mage')).channelledNow).toBeUndefined();
    });
});

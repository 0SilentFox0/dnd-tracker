import { describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { resolveCastTargets } from '@/lib/server/characters/core/utility-cast/targets';

interface Where {
    id?: string | { in: string[] };
    status?: string;
    type?: string;
    controlledBy?: string;
    OR?: Where[];
}

const HEROES = [
    { id: 'c', name: 'Caster', type: 'player', controlledBy: 'u' },
    { id: 'ally', name: 'Ally', type: 'player', controlledBy: 'v' },
    { id: 'pet', name: 'Pet', type: 'npc_hero', controlledBy: 'u' },
    { id: 'spy', name: 'Spy', type: 'npc_hero', controlledBy: 'dm' },
].map((h) => ({ ...h, status: 'active' }));

const matches = (hero: (typeof HEROES)[number], where: Where): boolean =>
    (typeof where.id !== 'string' || hero.id === where.id) &&
    (typeof where.id !== 'object' || where.id.in.includes(hero.id)) &&
    (!where.status || hero.status === where.status) &&
    (!where.type || hero.type === where.type) &&
    (!where.controlledBy || hero.controlledBy === where.controlledBy) &&
    (!where.OR || where.OR.some((w) => matches(hero, w)));

vi.mock('@/lib/db', () => ({
    prisma: {
        character: {
            findMany: async ({ where }: { where: Where }) =>
                HEROES.filter((h) => matches(h, where)),
        },
    },
}));

const cast = (isDM: boolean, ids: string[]) =>
    resolveCastTargets(
        {
            access: { userId: 'u', isDM },
            character: { id: 'c', name: 'Caster', campaignId: 'camp' },
        } as never,
        ids,
        5,
        false
    );

describe('targets of an out-of-combat cast', () => {
    it('a player names the party and their own heroes', async () => {
        await expect(cast(false, ['c', 'ally', 'pet'])).resolves.toHaveLength(3);
    });

    it('answers a hero the player does not see like a missing id', async () => {
        for (const id of ['spy', 'nobody'])
            await expect(cast(false, ['c', id])).rejects.toMatchObject({
                message: API_ERRORS.OOC_CAST_BAD_TARGETS,
                status: 422,
            });
    });

    it('the DM names any active hero', async () => {
        await expect(cast(true, ['spy', 'ally'])).resolves.toHaveLength(2);
    });
});

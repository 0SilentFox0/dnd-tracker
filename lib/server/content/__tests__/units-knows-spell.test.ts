import { describe, expect, it, vi } from 'vitest';

const units = vi.hoisted(() => [
    {
        id: 'u1',
        name: 'Mage',
        avatar: 'a',
        level: 3,
        raceId: 'r1',
        knownSpells: ['s1'],
        statblock: {},
        hp: 9,
    },
    {
        id: 'u2',
        name: 'Priest',
        avatar: null,
        level: 4,
        raceId: null,
        knownSpells: [],
        statblock: { creatureType: 'humanoid', size: 'medium' },
        spellcasting: { spells: [{ spellId: 's1' }] },
    },
    { id: 'u3', name: 'Brute', avatar: null, knownSpells: ['s2'] },
]);

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/cache/reference-data', () => ({
    getCachedUnits: vi.fn(async () => units),
}));

import { unitsResource } from '@/lib/server/content/resources/units';
import type { Actor } from '@/lib/utils/api/access/actor';

const actor: Actor = {
    campaignId: 'c1',
    userId: 'u',
    isDM: true,
    via: 'session',
    scopes: null,
};

const list = (qs: string) =>
    unitsResource.list?.(actor, new URLSearchParams(qs));

describe('units list knowsSpell', () => {
    it('returns compact rows of units that know the spell', async () => {
        expect(await list('knowsSpell=s1')).toEqual([
            { id: 'u1', name: 'Mage', avatar: 'a' },
            { id: 'u2', name: 'Priest', avatar: null },
        ]);
    });

    it('compact rows carry what the pickers group by', async () => {
        expect(await list('compact=1')).toEqual([
            { id: 'u1', name: 'Mage', avatar: 'a', level: 3, raceId: 'r1' },
            {
                id: 'u2',
                name: 'Priest',
                avatar: null,
                level: 4,
                raceId: null,
                statblock: { creatureType: 'humanoid' },
            },
            { id: 'u3', name: 'Brute', avatar: null },
        ]);
    });

    it('is unchanged without the parameter', async () => {
        expect(await list('')).toBe(units);
    });
});

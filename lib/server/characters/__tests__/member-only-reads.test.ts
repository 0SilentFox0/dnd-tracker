import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const h = {
    session: null as string | null,
    members: {} as Record<string, 'dm' | 'player'>,
    character: {} as Record<string, unknown>,
    createInventory: vi.fn(),
};

const membersOf = (args: { where?: { userId?: string } }) =>
    Object.entries(h.members)
        .filter(([userId]) => userId === args.where?.userId)
        .map(([userId, role]) => ({ userId, role }));

const campaign = (args: { where?: { userId?: string } }) => ({
    id: 'camp',
    name: 'Camp',
    kind: 'campaign',
    maxLevel: 20,
    allowPlayerEdit: true,
    inviteCode: 'SECRET',
    rules: { system: { key: 'dnd5e' } },
    members: membersOf(args),
});

fakeModule('@/lib/auth', () => ({ getSessionUserId: async () => h.session }));
fakeModule('@/lib/db', () => ({
    prisma: {
        campaign: {
            findUnique: async ({ select }: { select: { members: object } }) =>
                campaign(select.members),
        },
        character: {
            findUnique: async ({
                include,
            }: {
                include?: { campaign?: { include: { members: object } } };
            }) => ({
                ...h.character,
                ...(include?.campaign && {
                    campaign: campaign(include.campaign.include.members),
                }),
            }),
            findMany: async () => [{ id: 'ch', notes: null }],
        },
        characterInventory: { create: h.createInventory },
    },
}));

import { readCharacter } from '../operations/get';

import { readInventory } from '@/lib/server/characters/core/read/inventory';
import type { Actor } from '@/lib/utils/api/access/actor';

const actor = (userId: string, via: Actor['via']): Actor => ({
    campaignId: 'camp',
    userId,
    isDM: true,
    via,
    scopes: null,
});

const READS = [
    ['character', readCharacter],
    ['inventory', readInventory],
] as const;

beforeEach(() => {
    vi.clearAllMocks();
    h.session = 'owner';
    h.members = { dm: 'dm', owner: 'player', other: 'player' };
    h.character = {
        id: 'ch',
        campaignId: 'camp',
        controlledBy: 'owner',
        status: 'active',
        name: 'Hero',
        inventory: { characterId: 'ch', gold: 7 },
    };
});

describe.each(READS)('%s read', (_name, read) => {
    const status = async (who: string | null, campaignId = 'camp') => {
        h.session = who;

        return (await read(campaignId, 'ch')).status;
    };

    it('is open to the owner and the DM only', async () => {
        expect(await status('owner')).toBe(200);
        expect(await status('dm')).toBe(200);
        expect(await status('other')).toBe(403);
        expect(await status(null)).toBe(401);
    });

    it('closes for the owner once they leave the campaign', async () => {
        delete h.members.owner;

        const response = await read('camp', 'ch');

        expect(response.status).toBe(403);
        expect(await response.text()).not.toMatch(/Hero|SECRET|gold/);
    });

    it('stays open to the owner of a pending draft', async () => {
        h.character.status = 'pending';

        expect(await status('owner')).toBe(200);
    });

    it('a character of another campaign is not found', async () => {
        h.character.campaignId = 'elsewhere';

        expect(await status('dm')).toBe(404);
    });

    it.each(['token', 'session'] as const)(
        'an actor passed in (%s) needs a live membership',
        async (via) => {
            h.session = null;

            expect((await read('camp', 'ch', actor('dm', via))).status).toBe(
                200
            );
            expect((await read('camp', 'ch', actor('gone', via))).status).toBe(
                403
            );
        }
    );
});

describe('inventory read without a stored row', () => {
    it('answers the empty shape and writes nothing', async () => {
        h.character.inventory = null;

        const response = await readInventory('camp', 'ch');

        expect(await response.json()).toEqual({
            characterId: 'ch',
            gold: 0,
            silver: 0,
            copper: 0,
            equipped: {},
            backpack: [],
            items: [],
            stash: [],
            attuned: [],
        });
        expect(h.createInventory).not.toHaveBeenCalled();
    });
});

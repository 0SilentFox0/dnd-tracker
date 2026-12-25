/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: vi.fn(async () => undefined) },
}));
vi.mock('@/lib/auth', () => ({ getSessionUserId: async () => session.userId }));

import type { Prisma } from '@prisma/client';

import '@/lib/server/systems/registry';
import * as draftRoute from '@/app/api/campaigns/[id]/characters/[characterId]/draft/route';
import { prisma } from '@/lib/db';
import { lockCharacters } from '@/lib/server/characters/lock';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const tag = `draft-${randomUUID().slice(0, 8)}`;

const dm = `${tag}-dm`;

const player = `${tag}-player`;

const campaignId = `${tag}-c`;

const draft = (id: string) =>
    prisma.character.create({
        data: {
            id: `${tag}-${id}`,
            campaignId,
            name: 'Before',
            type: 'player',
            race: 'human',
            class: '',
            status: 'pending',
            controlledBy: player,
        },
    });

/** The player saves while the DM's write holds the row. */
async function saveDuring(
    characterId: string,
    data: Prisma.CharacterUpdateInput
) {
    session.userId = player;

    let saving: Promise<Response> = Promise.resolve(Response.error());

    await prisma.$transaction(
        async (tx) => {
            await lockCharacters(tx, [characterId]);

            saving = draftRoute.PATCH(
                new Request('http://x', {
                    method: 'PATCH',
                    body: JSON.stringify({ name: 'After' }),
                }),
                {
                    params: Promise.resolve({ id: campaignId, characterId }),
                }
            );

            await new Promise((resolve) => setTimeout(resolve, 1000));
            await tx.character.update({ where: { id: characterId }, data });
        },
        { timeout: 10_000 }
    );

    const res = await saving;

    const hero = await prisma.character.findUniqueOrThrow({
        where: { id: characterId },
    });

    return { status: res.status, hero };
}

describe.skipIf(!isLocalDevDatabaseEnv())('a wfrp draft saved under the DM', () => {
    beforeAll(async () => {
        await prisma.user.createMany({
            data: [dm, player].map((id) => ({
                id,
                email: `${id}@example.invalid`,
                displayName: id,
            })),
        });
        await prisma.campaign.create({
            data: {
                id: campaignId,
                name: tag,
                inviteCode: randomUUID(),
                dmUserId: dm,
                rules: WFRP_RULES,
                members: {
                    create: [
                        { userId: dm, role: 'dm' },
                        { userId: player, role: 'player' },
                    ],
                },
            },
        });
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { id: campaignId } });
        await prisma.user.deleteMany({ where: { id: { startsWith: tag } } });
        await prisma.$disconnect();
    });

    it('leaves a hero approved meanwhile as it was', async () => {
        const { id } = await draft('approved');

        const { status, hero } = await saveDuring(id, { status: 'active' });

        expect(status).toBe(400);
        expect(hero).toMatchObject({ name: 'Before', status: 'active' });
    });

    it('keeps a goal the DM added meanwhile', async () => {
        const { id } = await draft('goal');

        const goal = { id: 'g1', text: 'from the DM', kind: 'main', author: 'dm' };

        const { status, hero } = await saveDuring(id, { goals: [goal] });

        expect(status).toBe(200);
        expect(hero).toMatchObject({ name: 'After', goals: [goal] });
    });
});

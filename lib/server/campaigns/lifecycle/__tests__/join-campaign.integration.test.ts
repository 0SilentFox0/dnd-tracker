/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/cache/campaign-list', () => ({
    invalidateCampaignLists: vi.fn(),
}));
vi.mock('@/lib/server/pusher/terminate-user', () => ({
    terminateUserSockets: vi.fn(),
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import {
    removeCampaignMember,
    rotateInviteCode,
} from '@/lib/server/campaigns/action-service';
import { joinCampaignByCode } from '@/lib/server/campaigns/lifecycle/join-campaign';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { sessionDmActor } from '@/lib/utils/api/access/actor';

const OLD_CODE = randomUUID().toUpperCase();

const dm = randomUUID();

const joiner = randomUUID();

const other = randomUUID();

let campaignId = '';

const join = () =>
    joinCampaignByCode(
        joiner,
        { id: joiner, email: `${joiner}@test.invalid` } as never,
        OLD_CODE
    );

const isMember = async () =>
    (await prisma.campaignMember.count({
        where: { campaignId, userId: joiner },
    })) === 1;

const lockWaiters = async () => {
    const [{ n }] = await prisma.$queryRaw<Array<{ n: number }>>`
        SELECT count(*)::int AS n FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`;

    return n;
};

/** Holds the campaign row as a writer would; `during` runs once `start` waits for a lock. */
async function whileRowIsLocked<T>(
    start: () => Promise<T>,
    during: (tx: Prisma.TransactionClient) => Promise<unknown>
): Promise<PromiseSettledResult<T>> {
    const { pending } = await prisma.$transaction(
        async (tx) => {
            await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${campaignId} FOR UPDATE`;

            const waiting = Promise.allSettled([start()]);

            await vi.waitFor(
                async () => expect(await lockWaiters()).toBeGreaterThan(0),
                { timeout: 5_000 }
            );
            await during(tx);

            return { pending: waiting };
        },
        { timeout: 15_000 }
    );

    return (await pending)[0];
}

describe.skipIf(!isLocalDevDatabaseEnv())(
    'join vs invite code rotation',
    () => {
        beforeEach(async () => {
            await prisma.campaign.deleteMany({ where: { dmUserId: dm } });

            for (const id of [dm, joiner, other])
                await prisma.user.upsert({
                    where: { id },
                    create: {
                        id,
                        email: `${id}@test.invalid`,
                        displayName: id,
                    },
                    update: {},
                });

            const campaign = await prisma.campaign.create({
                data: {
                    name: 'join race',
                    dmUserId: dm,
                    inviteCode: OLD_CODE,
                    members: {
                        create: [
                            { userId: dm, role: CampaignRole.DM },
                            { userId: other, role: CampaignRole.PLAYER },
                        ],
                    },
                },
            });

            campaignId = campaign.id;
        });

        afterAll(async () => {
            await prisma.campaign.deleteMany({ where: { dmUserId: dm } });
            await prisma.user.deleteMany({
                where: { id: { in: [dm, joiner, other] } },
            });
            await prisma.$disconnect();
        });

        it('a join that waited for the rotation gets 404', async () => {
            const result = await whileRowIsLocked(join, (tx) =>
                tx.campaign.update({
                    where: { id: campaignId },
                    data: { inviteCode: randomUUID().toUpperCase() },
                })
            );

            expect(result).toMatchObject({
                status: 'rejected',
                reason: { status: 404, message: API_ERRORS.CAMPAIGN_NOT_FOUND },
            });
            expect(await isMember()).toBe(false);
        });

        it('a join that waited for another write still succeeds', async () => {
            const result = await whileRowIsLocked(join, async () => undefined);

            expect(result).toMatchObject({
                status: 'fulfilled',
                value: { ok: true },
            });
            expect(await isMember()).toBe(true);
        });

        it('parallel joins, a rotation and a removal finish without a deadlock', async () => {
            const actor = sessionDmActor(campaignId, dm);

            const { id: memberId } =
                await prisma.campaignMember.findFirstOrThrow({
                    where: { campaignId, userId: other },
                });

            const [first, second, rotated, removed] = await Promise.allSettled([
                join(),
                join(),
                rotateInviteCode(actor),
                removeCampaignMember(actor, memberId),
            ]);

            expect([rotated.status, removed.status]).toEqual([
                'fulfilled',
                'fulfilled',
            ]);

            // a loser is either late for the code (404) or told it is already a member
            for (const result of [first, second])
                if (result.status === 'rejected')
                    expect(result.reason.status).toBe(404);
        });
    }
);

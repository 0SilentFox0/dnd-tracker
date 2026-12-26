import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { prisma } from '@/lib/db';
import { getCampaignForLayout } from '@/lib/server/campaigns/access';
import { readCharacter } from '@/lib/server/characters/operations/get';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { tokenActorOf } from '@/lib/utils/api/access/actor';

// hoisted above every import: the counter has to be there before lib/db
const { countQueries } = await vi.hoisted(
    () => import('@/lib/server/battles/__tests__/support/query-counter')
);

const tag = 'cover-reads';

const cover = `data:image/png;base64,${'A'.repeat(160_000)}`;

describe.skipIf(!isLocalDevDatabaseEnv())(
    'a campaign with an uploaded cover kept in the row',
    () => {
        const cleanup = async () => {
            await prisma.campaign.deleteMany({ where: { id: tag } });
            await prisma.user.deleteMany({ where: { id: tag } });
        };

        beforeAll(async () => {
            await cleanup();
            await prisma.user.create({
                data: { id: tag, email: `${tag}@x.test`, displayName: tag },
            });
            await prisma.campaign.create({
                data: {
                    id: tag,
                    name: tag,
                    inviteCode: `${tag}-code`,
                    dmUserId: tag,
                    coverImage: cover,
                    rules: { system: { key: 'dnd5e' } },
                    members: { create: [{ userId: tag, role: 'dm' }] },
                },
            });
            await prisma.character.create({
                data: {
                    id: `${tag}-hero`,
                    campaignId: tag,
                    name: 'Hero',
                    type: 'player',
                    race: 'human',
                    class: '',
                    controlledBy: tag,
                },
            });
        });

        afterAll(async () => {
            await cleanup();
            await prisma.$disconnect();
        });

        it('page access does not read the cover', async () => {
            const { value, bytes } = await countQueries(() =>
                getCampaignForLayout(tag, tag)
            );

            expect(value?.name).toBe(tag);
            expect(bytes / 1024).toBeLessThan(16);
        });

        it('a read of a hero neither reads nor sends it', async () => {
            const { value, bytes } = await countQueries(async () => {
                const res = await readCharacter(
                    tag,
                    `${tag}-hero`,
                    tokenActorOf({
                        campaignId: tag,
                        userId: tag,
                        scopes: ['characters:read'],
                    })
                );

                return res.text();
            });

            expect(value).toContain('Hero');
            expect(value).not.toContain('AAAAAAAA');
            expect(bytes / 1024).toBeLessThan(48);
        });
    }
);

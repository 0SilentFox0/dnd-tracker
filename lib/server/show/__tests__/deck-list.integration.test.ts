/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/db';
import { listDecks, toSlideDeck } from '@/lib/server/show/deck-store';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';

const tag = `decklist-${randomUUID().slice(0, 8)}`;

const other = `${tag}-other`;

const image = (n: number) => ({
    id: `slide-000${n}`,
    imageUrl: `https://cdn.example.invalid/${n}.webp`,
});

const text = { id: 'slide-0009', kind: 'text', text: 'Prologue' };

const DECKS: Array<[title: string, slides: Prisma.InputJsonValue]> = [
    ['pictures', [image(1), image(2), image(3)]],
    ['text first', [text, image(4)]],
    ['text only', [text]],
    ['empty', []],
    ['broken column', { slides: [image(5)] }],
];

describe.skipIf(!isLocalDevDatabaseEnv())('deck list', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: { id: tag, email: `${tag}@test.invalid`, displayName: tag },
        });

        for (const id of [tag, other])
            await prisma.campaign.create({
                data: { id, name: id, inviteCode: id, dmUserId: tag },
            });

        for (const [i, [title, slides]] of DECKS.entries())
            await prisma.slideDeck.create({
                data: {
                    campaignId: tag,
                    title,
                    slides,
                    sortOrder: DECKS.length - i,
                },
            });

        await prisma.slideDeck.create({
            data: { campaignId: other, title: 'foreign', slides: [image(6)] },
        });
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { dmUserId: tag } });
        await prisma.user.deleteMany({ where: { id: tag } });
        await prisma.$disconnect();
    });

    it('counts slides and picks the cover as reading them would, for this campaign only', async () => {
        const rows = await prisma.slideDeck.findMany({
            where: { campaignId: tag },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        });

        const expected = rows.map(toSlideDeck).map(({ slides, ...deck }) => ({
            ...deck,
            slideCount: slides.length,
            coverUrl: slides.find((s) => s.imageUrl)?.imageUrl ?? null,
        }));

        const listed = await listDecks(tag);

        expect(listed).toEqual(expected);
        expect(listed.map((d) => [d.title, d.slideCount])).toEqual([
            ['broken column', 0],
            ['empty', 0],
            ['text only', 1],
            ['text first', 2],
            ['pictures', 3],
        ]);
        expect(listed[3].coverUrl).toBe(image(4).imageUrl);
    });
});

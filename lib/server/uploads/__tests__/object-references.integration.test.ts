import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';
import { referencedObjectNames } from '@/lib/server/uploads/object-references';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const marker = `refs-${randomUUID()}`;

const name = (ext: string) => `${randomUUID().replaceAll('-', '')}.${ext}`;

const files = {
    inText: name('webp'),
    inJson: name('png'),
    inQuery: name('mp3'),
    nowhere: name('webp'),
    seeded: `${randomUUID().slice(0, 8)}_hero-${randomUUID().slice(0, 8)}.webp`,
    upper: name('webp'),
    lower: name('webp'),
    twice: name('webp'),
    encodedSeeded: `hero-${randomUUID().slice(0, 8)}.webp`,
};

// the way next/image and query strings store an address
const encoded = (n: string) =>
    `/_next/image?url=${encodeURIComponent(url(n))}&w=640`;

const url = (n: string) => `https://example.invalid/bucket/${marker}/${n}`;

describe.skipIf(!isLocalDevDatabaseEnv())(
    'referencedObjectNames (local DB)',
    () => {
        beforeAll(async () => {
            await raw.user.create({
                data: {
                    id: marker,
                    email: `${marker}@example.invalid`,
                    displayName: marker,
                    diceStyle: {
                        nested: [
                            { url: url(files.inJson) },
                            `say "${url(files.inQuery)}?v=1"`,
                        ],
                    },
                },
            });
            await raw.campaign.create({
                data: {
                    id: marker,
                    name: `text ${url(files.inText)} and ${url(files.seeded)}.`,
                    dmUserId: marker,
                    inviteCode: marker,
                    description: [
                        encoded(files.upper),
                        encoded(files.lower).replaceAll('%2F', '%2f'),
                        encodeURIComponent(encoded(files.twice)),
                        encoded(files.encodedSeeded),
                    ].join(' '),
                },
            });
        });

        afterAll(async () => {
            await raw.campaign.deleteMany({ where: { id: marker } });
            await raw.user.deleteMany({ where: { id: marker } });
            await raw.$disconnect();
        });

        it('finds a name in plain text and deep in JSON of any table', async () => {
            const found = await referencedObjectNames(Object.values(files));

            expect([...found].sort()).toEqual(
                Object.values(files)
                    .filter((f) => f !== files.nowhere)
                    .sort()
            );
        });
    }
);

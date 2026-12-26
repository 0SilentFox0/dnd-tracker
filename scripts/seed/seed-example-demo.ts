#!/usr/bin/env tsx
import '@/lib/server/systems/registry';
import '@/lib/utils/rules/systems/registry';
import { prisma } from '@/lib/db';
import { ensureDemoCopy, resetDemoCopy } from '@/lib/server/demo';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

async function seed(userId: string) {
    const existing = await prisma.campaign.findUnique({
        where: { demoOwnerId: userId },
        select: { id: true },
    });

    if (existing) {
        await resetDemoCopy({ campaignId: existing.id, userId });
        console.info(`Reset personal Demo copy: ${existing.id}`);

        return;
    }

    const { campaignId } = await ensureDemoCopy(userId);

    console.info(`Seeded personal Demo copy: ${campaignId}`);
}

async function main() {
    const userId = process.argv[2];

    const allowRemote = process.argv.includes('--allow-remote');

    const expectedHost = process.argv
        .find((arg) => arg.startsWith('--expected-host='))
        ?.slice('--expected-host='.length);

    if (!userId)
        throw new Error(
            'Usage: pnpm seed:example-demo <existing-user-id> [--allow-remote --expected-host=<production-db-host>]'
        );

    const host = assertSeedTarget(process.env.DATABASE_URL, allowRemote);

    if (
        allowRemote &&
        (process.env.VERCEL_ENV !== 'production' ||
            !expectedHost ||
            host !== expectedHost)
    ) {
        throw new Error(
            'Remote seeding requires Vercel production environment and an exact --expected-host match.'
        );
    }

    if (
        !(await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        }))
    )
        throw new Error(`User ${userId} does not exist`);

    console.info(`${allowRemote ? 'Production' : 'Local'} database: ${host}`);
    await seed(userId);
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());

#!/usr/bin/env tsx
/**
 * Run once when switching Stripe from test to live keys: sandbox customers, subscriptions and
 * webhook events mean nothing to the live account. Dry run unless `--yes`; a remote host needs `--allow-remote`.
 *   pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/billing/purge-sandbox-billing.ts [--yes] [--allow-remote]
 * Point DATABASE_URL at the database being switched (production: DIRECT_URL or the pooler).
 */
import { prisma } from '@/lib/db';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

async function main() {
    const apply = process.argv.includes('--yes');

    const host = assertSeedTarget(
        process.env.DATABASE_URL,
        process.argv.includes('--allow-remote')
    );

    console.log(`Database host: ${host}`);

    const counts = {
        subscriptions: await prisma.subscription.count(),
        stripeEvents: await prisma.stripeEvent.count(),
        billingCustomers: await prisma.billingCustomer.count(),
    };

    console.log(counts);

    if (!apply) {
        console.log('Dry run: nothing deleted. Re-run with --yes to apply.');

        return;
    }

    const [subscriptions, stripeEvents, billingCustomers] =
        await prisma.$transaction([
            prisma.subscription.deleteMany(),
            prisma.stripeEvent.deleteMany(),
            prisma.billingCustomer.deleteMany(),
        ]);

    console.log({
        subscriptions: subscriptions.count,
        stripeEvents: stripeEvents.count,
        billingCustomers: billingCustomers.count,
    });
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());

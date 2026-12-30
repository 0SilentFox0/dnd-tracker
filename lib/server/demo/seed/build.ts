import { Prisma } from '@prisma/client';

import { seedBattles } from './battles';
import { seedExtras } from './extras';
import { demoSeedHooks } from './hooks';
import { demoIds } from './ids';
import { json, type SeedCtx } from './lib';
import { copySrdLibraries } from './libraries';
import { seedScenario } from './scenario';
import { seedWorld } from './world';

import { prisma } from '@/lib/db';
import { DEMO_RULES, demoPack } from '@/lib/server/demo/pack';

export async function buildDemoCampaign({
    campaignId,
    userId,
}: {
    campaignId: string;
    userId: string;
}) {
    const owner = { campaignId, userId, ids: demoIds(campaignId) };

    const hooks = demoSeedHooks();

    await prisma.campaign.update({
        where: { id: campaignId },
        data: {
            ...demoPack().campaign,
            locale: 'en',
            rules: json(DEMO_RULES),
            allowPlayerEdit: false,
            mapLibraryEnabled: false,
            coverImage: null,
            uiLayout: Prisma.DbNull,
            uiVersion: { increment: 1 },
            xpMultiplier: 2.5,
            friendlyFire: false,
            critChoiceByDm: false,
            aiInstructions: null,
        },
    });

    const ctx: SeedCtx = {
        ...owner,
        pack: await copySrdLibraries(owner, hooks),
    };

    await prisma.$transaction(
        async (tx) => {
            await tx.acquaintance.deleteMany({ where: { campaignId } });
            await tx.scenarioPage.deleteMany({ where: { campaignId } });
            await tx.slideDeck.deleteMany({ where: { campaignId } });
            await tx.battleScene.deleteMany({ where: { campaignId } });
            await tx.worldMap.deleteMany({ where: { campaignId } });
            await tx.campaignTrack.deleteMany({ where: { campaignId } });
            await tx.quest.deleteMany({ where: { campaignId } });
            await tx.campaignLore.deleteMany({ where: { campaignId } });
            await tx.campaignRulesVersion.deleteMany({ where: { campaignId } });
            for (const hook of hooks) await hook.reset(tx, ctx);

            await seedWorld(tx, ctx);
            await seedExtras(tx, ctx);
            for (const hook of hooks) await hook.seed(tx, ctx);
            await seedBattles(tx, ctx);
            await seedScenario(tx, ctx);
        },
        { timeout: 120_000, maxWait: 10_000 }
    );
}

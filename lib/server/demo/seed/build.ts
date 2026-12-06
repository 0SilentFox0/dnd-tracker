import { seedBattles } from './battles';
import { seedExtras } from './extras';
import { demoSeedHooks } from './hooks';
import type { DemoIds } from './ids';
import { demoIds } from './ids';
import { json, type NamedRow, targetId } from './lib';
import { copySrdLibraries } from './libraries';
import { seedScenario } from './scenario';
import { seedWorld } from './world';

import { DEMO_CAMPAIGN, DEMO_RULES } from '@/data/example-demo-content';
import { prisma } from '@/lib/db';

export async function buildDemoCampaign({
    campaignId,
    userId,
}: {
    campaignId: string;
    userId: string;
}) {
    const ids: DemoIds = demoIds(campaignId);

    const ctx = { campaignId, userId, ids };

    const hooks = demoSeedHooks();

    await prisma.campaign.update({
        where: { id: campaignId },
        data: {
            name: DEMO_CAMPAIGN.name,
            description: DEMO_CAMPAIGN.description,
            credits: DEMO_CAMPAIGN.credits,
            locale: 'en',
            maxLevel: 20,
            rules: json(DEMO_RULES),
            allowPlayerEdit: false,
            mapLibraryEnabled: false,
            coverImage: null,
            xpMultiplier: 2.5,
            friendlyFire: false,
            critChoiceByDm: false,
            aiInstructions: null,
        },
    });

    const srd = await copySrdLibraries(campaignId, userId, ids, hooks);

    const unitId = (name: string) =>
        targetId(srd.bundle.units as NamedRow[], srd.idMap, name, 'unit');

    const spellId = (name: string) =>
        targetId(srd.bundle.spells as NamedRow[], srd.idMap, name, 'spell');

    const unitParticipants = (
        rows: Array<{ name: string; side: 'ally' | 'enemy'; quantity?: number }>
    ) =>
        rows.map((row) => ({
            id: unitId(row.name),
            type: 'unit',
            side: row.side,
            ...(row.quantity && { quantity: row.quantity }),
        }));

    await prisma.$transaction(
        async (tx) => {
            await tx.acquaintance.deleteMany({ where: { campaignId } });
            await tx.scenarioPage.deleteMany({ where: { campaignId } });
            await tx.slideDeck.deleteMany({ where: { campaignId } });
            await tx.battleScene.deleteMany({ where: { campaignId } });
            await tx.worldMap.deleteMany({ where: { campaignId } });
            await tx.campaignTrack.deleteMany({ where: { campaignId } });
            await tx.quest.deleteMany({ where: { campaignId } });
            for (const hook of hooks) await hook.reset(tx, ctx);

            await seedWorld(tx, ctx);
            await seedExtras(tx, ctx);
            for (const hook of hooks) await hook.seed(tx, ctx);
            await seedBattles(tx, ctx, unitParticipants);
            await seedScenario(tx, ctx, { unit: unitId, spell: spellId });
        },
        { timeout: 120_000, maxWait: 10_000 }
    );
}

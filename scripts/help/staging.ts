import { Prisma } from '@prisma/client';

import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { demoIds } from '@/lib/server/demo/seed/ids';
import { buildAndStoreSummary } from '@/lib/server/sessions/summary-store';
import type { FixtureKey } from '@/scripts/help/fixtures';

const HOUR_MS = 60 * 60 * 1000;

/** Stands in as the DM where the shots need the signed-in user as a player. A local row, not an account. */
export const NARRATOR = {
    id: 'help-shots-narrator',
    email: 'narrator@help-shots.invalid',
    displayName: 'Narrator',
};

export async function ensureNarrator() {
    await prisma.user.upsert({
        where: { id: NARRATOR.id },
        create: NARRATOR,
        update: {},
    });
}

export const asPlayer = (campaignId: string, userId: string) =>
    prisma.campaignMember.upsert({
        where: { campaignId_userId: { campaignId, userId } },
        create: { campaignId, userId, role: CampaignRole.PLAYER },
        update: {},
    });

/** A live session ends itself when idle, so every run reopens it */
const keepSessionLive = (campaignId: string) =>
    prisma.worldSession.updateMany({
        where: { id: demoIds(campaignId).session },
        // an old start would let the app close it again as idle
        data: { startedAt: new Date(), endedAt: null, endReason: null },
    });

async function ensureEndedSession(campaignId: string) {
    const id = `${campaignId}ended`;

    const startedAt = new Date(Date.now() - 30 * HOUR_MS);

    await prisma.worldSession.upsert({
        where: { id },
        create: {
            id,
            campaignId,
            name: 'The first bell',
            color: '#c9b37a',
            startedAt,
            endedAt: new Date(startedAt.getTime() + 4 * HOUR_MS),
        },
        update: {},
    });
    await buildAndStoreSummary(id);

    return id;
}

/** The hero waiting for the DM's approval */
async function ensureDraftHero(campaignId: string) {
    const id = `${campaignId}draft`;

    if (await prisma.character.findUnique({ where: { id } })) return;

    const scout = await prisma.character.findUniqueOrThrow({
        where: { id: demoIds(campaignId).characters.scout },
    });

    await ensureNarrator();
    await asPlayer(campaignId, NARRATOR.id);

    // a null column is left to its default
    const data = Object.fromEntries(
        Object.entries(scout).filter(([, value]) => value !== null)
    );

    await prisma.character.create({
        data: {
            ...(data as unknown as Prisma.CharacterUncheckedCreateInput),
            id,
            name: 'Wren, new recruit',
            controlledBy: NARRATOR.id,
            level: 1,
            status: CharacterStatus.PENDING,
        },
    });
}

/** Players see an acquaintance once the section that introduced it is played */
async function revealAcquaintances(campaignId: string) {
    await prisma.campaign.update({
        where: { id: campaignId },
        data: { acquaintancesEnabled: true },
    });
    await prisma.$executeRaw`
        UPDATE scenario_pages SET content = jsonb_set(content, '{sections}', (
            SELECT jsonb_agg(section || '{"played": true}'::jsonb)
            FROM jsonb_array_elements(content->'sections') AS section))
        WHERE "campaignId" = ${campaignId}
            AND jsonb_array_length(content->'sections') > 0`;
}

export async function stageFixture(
    campaignId: string,
    key: FixtureKey
): Promise<Record<string, string>> {
    if (key === 'grim') return {};

    await keepSessionLive(campaignId);

    if (key === 'demo-player') await revealAcquaintances(campaignId);

    if (key !== 'demo') return {};

    await ensureDraftHero(campaignId);

    return { sessionId: await ensureEndedSession(campaignId) };
}

import { Prisma } from '@prisma/client';

import { DM_ACTOR } from '@/lib/constants/battle';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { executeBattleOperation } from '@/lib/server/battles/execute-battle-operation';
import { demoIds } from '@/lib/server/demo/seed/ids';
import { buildAndStoreSummary } from '@/lib/server/sessions/summary-store';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import type { FixtureKey } from '@/scripts/help/fixtures';
import {
    ensureGrimHero,
    ensureJournalEntry,
    ensureLevelUp,
    ensureLore,
    ensureMarkerNote,
    ensureScale,
    ensureUnseenAcquaintance,
} from '@/scripts/help/staging-rows';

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
            ...(data as Prisma.CharacterUncheckedCreateInput),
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
        UPDATE scenario_pages SET "updatedAt" = clock_timestamp(), content = jsonb_set(content, '{sections}', (
            SELECT jsonb_agg(section || '{"played": true}'::jsonb)
            FROM jsonb_array_elements(content->'sections') AS section))
        WHERE "campaignId" = ${campaignId}
            AND jsonb_array_length(content->'sections') > 0`;
}

const versionOf = async (battleId: string) =>
    (
        await prisma.battleScene.findUniqueOrThrow({
            where: { id: battleId },
            select: { version: true },
        })
    ).version;

async function operate(
    campaignId: string,
    {
        dmId,
        battleId,
        operation,
        input,
    }: { dmId: string; battleId: string; operation: string; input: unknown }
) {
    await executeBattleOperation(sessionDmActor(campaignId, dmId), {
        operation,
        battleId,
        input,
        expectedVersion: await versionOf(battleId),
    });
}

/** An effect on the hero's card and a line with a rollback button in the log */
async function ensurePoisonedScout(campaignId: string, dmId: string) {
    const ids = demoIds(campaignId);

    const battleId = ids.battles.grove;

    if (
        await prisma.battleEvent.findFirst({
            where: { battleId, actorId: DM_ACTOR.actorId },
        })
    )
        return;

    const scout = await prisma.battleParticipant.findFirstOrThrow({
        where: { battleId, sourceId: ids.characters.scout },
    });

    await operate(campaignId, {
        dmId,
        battleId,
        operation: 'conditions',
        input: {
            action: 'apply',
            participantId: scout.id,
            condition: 'poisoned',
            rounds: 3,
        },
    });
}

/** A second battle with a plan that waits for the DM's answer, so that its card stays off the first one */
async function ensurePlannedBattle(campaignId: string, dmId: string) {
    const battleId = demoIds(campaignId).battles.maze;

    const battle = await prisma.battleScene.findUniqueOrThrow({
        where: { id: battleId },
        select: { status: true },
    });

    if (battle.status !== 'prepared') return battleId;

    const trigger = (id: string, round: number, label: string) => ({
        id,
        label,
        mode: 'ask',
        repeat: false,
        enabled: true,
        when: { type: 'roundStart', round },
        conditions: [],
        actions: [
            { type: 'weather', weather: 'rain' },
            {
                type: 'message',
                text: 'Water rises in the vault.',
                audience: 'all',
            },
        ],
    });

    await operate(campaignId, {
        dmId,
        battleId,
        operation: 'plan-update',
        input: {
            triggers: [
                trigger('help-flood', 1, 'The roots flood'),
                trigger('help-collapse', 3, 'The ceiling gives way'),
            ],
        },
    });
    await operate(campaignId, {
        dmId,
        battleId,
        operation: 'start',
        input: {},
    });

    return battleId;
}

/** The player cannot start a battle or pass turns: the narrator does, up to the scout's turn */
async function ensureScoutTurn(campaignId: string) {
    const ids = demoIds(campaignId);

    const battleId = ids.battles.grove;

    const actor = sessionDmActor(campaignId, NARRATOR.id);

    for (let turn = 0; turn < 20; turn++) {
        const battle = await prisma.battleScene.findUniqueOrThrow({
            where: { id: battleId },
            select: {
                status: true,
                version: true,
                currentTurnIndex: true,
                battleParticipants: {
                    select: { orderIndex: true, sourceId: true },
                },
            },
        });

        const current = battle.battleParticipants.find(
            (p) => p.orderIndex === battle.currentTurnIndex
        );

        if (current?.sourceId === ids.characters.scout) return;

        await executeBattleOperation(actor, {
            operation: battle.status === 'prepared' ? 'start' : 'next-turn',
            battleId,
            input: {},
            expectedVersion: battle.version,
        });
    }

    throw new Error('The scout never got a turn.');
}

export async function stageFixture(
    campaignId: string,
    { key, userId }: { key: FixtureKey; userId: string }
): Promise<Record<string, string>> {
    if (key === 'grim')
        return { heroId: await ensureGrimHero(campaignId, userId) };

    if (key === 'heroes' || key === 'blank') return {};

    await keepSessionLive(campaignId);
    await ensureLore(campaignId);

    if (key === 'demo-player') {
        await revealAcquaintances(campaignId);
        await ensureScoutTurn(campaignId);
        await ensurePoisonedScout(campaignId, NARRATOR.id);
        await ensureUnseenAcquaintance(campaignId, userId);
        await ensureScale(campaignId);
    }

    if (key !== 'demo') return {};

    await ensureDraftHero(campaignId);
    await ensureJournalEntry(campaignId);
    await ensureNarrator();
    await ensureMarkerNote(campaignId, NARRATOR.id);

    await prisma.campaign.update({
        where: { id: campaignId },
        data: { mapLibraryEnabled: true },
    });

    // the first battle is started by the shot itself
    const grove = await prisma.battleScene.findUniqueOrThrow({
        where: { id: demoIds(campaignId).battles.grove },
        select: { status: true },
    });

    if (grove.status === 'active')
        await ensurePoisonedScout(campaignId, userId);

    return {
        levelUpId: await ensureLevelUp(campaignId),
        sessionId: await ensureEndedSession(campaignId),
        mazeId: await ensurePlannedBattle(campaignId, userId),
    };
}

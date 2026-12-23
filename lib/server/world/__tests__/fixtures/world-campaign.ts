import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const tag = randomUUID().slice(0, 8);

export const wid = (name: string) => `wt-${tag}-${name}`;

export const W = {
    campaign: wid('campaign'),
    dm: wid('dm'),
    ann: wid('ann'),
    bob: wid('bob'),
    annHero: wid('hero-a'),
    bobHero: wid('hero-b'),
    root: wid('root'),
    cave: wid('cave'),
    gate: wid('gate'),
};

const RULES = {
    ...DEFAULT_RULES,
    outOfCombat: { ...DEFAULT_RULES.outOfCombat, persistResources: true },
};

export const SPENT = { slotsSpent: { '1': 2 } };

export async function seedWorldCampaign() {
    for (const id of [W.dm, W.ann, W.bob])
        await prisma.user.create({
            data: { id, email: `${id}@test.invalid`, displayName: id },
        });

    await prisma.campaign.create({
        data: {
            id: W.campaign,
            name: 'World fixture',
            inviteCode: W.campaign,
            dmUserId: W.dm,
            rules: RULES as unknown as Prisma.InputJsonValue,
            members: {
                create: [
                    { userId: W.dm, role: 'dm' },
                    { userId: W.ann, role: 'player' },
                    { userId: W.bob, role: 'player' },
                ],
            },
        },
    });

    for (const [id, controlledBy] of [
        [W.annHero, W.ann],
        [W.bobHero, W.bob],
    ])
        await prisma.character.create({
            data: {
                id,
                campaignId: W.campaign,
                type: CharacterType.PLAYER,
                controlledBy,
                name: id,
                class: 'wizard',
                race: 'human',
                resources: SPENT,
            },
        });
}

const map = (id: string, over: Partial<Prisma.WorldMapUncheckedCreateInput> = {}) =>
    prisma.worldMap.create({
        data: {
            id,
            campaignId: W.campaign,
            name: id,
            imageUrl: `/${id}.webp`,
            width: 1000,
            height: 1000,
            revealRadius: 0.1,
            ...over,
        },
    });

export const addMarker = (
    id: string,
    over: Partial<Prisma.WorldMarkerUncheckedCreateInput> = {}
) =>
    prisma.worldMarker.create({
        data: {
            id,
            mapId: W.root,
            kind: 'point',
            x: 0.5,
            y: 0.5,
            name: id,
            ...over,
        },
    });

/** Root map with the gate marker into a nested cave; both heroes stand at (0.2, 0.2) of the root. */
export async function resetWorld() {
    await prisma.worldTravelLog.deleteMany({
        where: { campaignId: W.campaign },
    });
    await prisma.worldSession.deleteMany({ where: { campaignId: W.campaign } });
    await prisma.worldMap.deleteMany({ where: { campaignId: W.campaign } });
    await prisma.characterLog.deleteMany({
        where: { campaignId: W.campaign },
    });
    await prisma.campaign.update({
        where: { id: W.campaign },
        data: { gameMinutes: 100 },
    });
    await prisma.character.updateMany({
        where: { campaignId: W.campaign },
        data: { resources: SPENT, sheetEffects: [] },
    });

    await map(W.root);
    await addMarker(W.gate);
    await map(W.cave, { parentMarkerId: W.gate });
    await prisma.worldPosition.createMany({
        data: [W.annHero, W.bobHero].map((characterId) => ({
            characterId,
            campaignId: W.campaign,
            mapId: W.root,
            x: 0.2,
            y: 0.2,
        })),
    });
}

export async function dropWorldCampaign() {
    await prisma.campaign.deleteMany({ where: { id: W.campaign } });
    await prisma.user.deleteMany({
        where: { id: { in: [W.dm, W.ann, W.bob] } },
    });
}

/** Everything a journey may write. */
export async function journeyState() {
    const campaignId = W.campaign;

    const [campaign, positions, heroes, reveals, log, characterLog] =
        await Promise.all([
            prisma.campaign.findUniqueOrThrow({
                where: { id: campaignId },
                select: { gameMinutes: true },
            }),
            prisma.worldPosition.findMany({
                where: { campaignId },
                select: { characterId: true, mapId: true, x: true, y: true },
                orderBy: { characterId: 'asc' },
            }),
            prisma.character.findMany({
                where: { campaignId },
                select: { id: true, resources: true },
                orderBy: { id: 'asc' },
            }),
            prisma.worldReveal.count({ where: { map: { campaignId } } }),
            prisma.worldTravelLog.count({ where: { campaignId } }),
            prisma.characterLog.count({ where: { campaignId } }),
        ]);

    return { ...campaign, positions, heroes, reveals, log, characterLog };
}

/** Makes every travel-log insert of this campaign fail, after a pause: the last write of a journey. */
export const breakTravelLog = async (pauseSec = 0) => {
    await prisma.$executeRawUnsafe(`
        CREATE OR REPLACE FUNCTION wt_break_log() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN PERFORM pg_sleep(${pauseSec}); RAISE EXCEPTION 'travel log is broken'; END $$`);
    await prisma.$executeRawUnsafe(`
        CREATE TRIGGER wt_break_log BEFORE INSERT ON world_travel_log
        FOR EACH ROW WHEN (NEW."campaignId" = '${W.campaign}')
        EXECUTE FUNCTION wt_break_log()`);
};

export const mendTravelLog = () =>
    prisma.$executeRawUnsafe(
        'DROP TRIGGER IF EXISTS wt_break_log ON world_travel_log'
    );

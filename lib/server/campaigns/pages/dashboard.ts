import { cache } from 'react';
import type { Prisma } from '@prisma/client';

import 'server-only';
import '@/lib/server/systems/registry';
import { BattleStatus, ParticipantSourceType } from '@/lib/constants/battle';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { bakedStatsFor } from '@/lib/server/characters/operations/list-baked-stats';
import { WITHOUT_NOTES } from '@/lib/server/characters/private-notes';
import { latestPublishedVersion } from '@/lib/server/templates/publish/publish';
import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import { heroFigures } from '@/lib/utils/characters/hero-figures';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { withStoredColumns } from '@/lib/utils/rules/systems/columns/column-view';
import type {
    DmDashboardData,
    PlayerDashboardData,
} from '@/types/campaign/campaigns';
import type { SessionHeadline } from '@/types/campaign/sessions';
import type { RevealShape } from '@/types/campaign/world';

const ROOT_WORLD_MAP = (campaignId: string) => ({
    campaignId,
    parentMarkerId: null,
});

const HERO_SELECT = {
    id: true,
    name: true,
    level: true,
    race: true,
    class: true,
    avatar: true,
    armorClass: true,
    speed: true,
    constitution: true,
    archetype: true,
    characteristics: true,
} as const;

/** The figures by the rules of the campaign; the columns they come from stay on the server */
function withFigures<Row extends Parameters<typeof heroFigures>[0]>(
    stored: Row,
    rules: Ruleset,
    built?: Parameters<typeof heroFigures>[2]
) {
    const {
        characteristics: _characteristics,
        constitution: _constitution,
        archetype: _archetype,
        ...hero
    } = withStoredColumns(stored);

    return {
        ...hero,
        ...heroFigures(withStoredColumns(stored), rules, built),
    };
}

/** What no figure is computed from stays in the database */
const BUILD_ROW = {
    omit: {
        ...WITHOUT_NOTES,
        goals: true,
        reviewNote: true,
        seenLevel: true,
        languages: true,
        alignment: true,
        createdAt: true,
        updatedAt: true,
    },
    include: {
        inventory: {
            omit: { backpack: true, stash: true, updatedAt: true },
        },
    },
} satisfies Prisma.CharacterDefaultArgs;

/** One campaign context for the whole party: the cards show what the sheets compute */
async function builtStatsFor(campaignId: string, ids: string[]) {
    if (!ids.length) return new Map<string, never>();

    const rows = await prisma.character.findMany({
        where: { id: { in: ids } },
        ...BUILD_ROW,
    });

    // the builder is typed for a whole row and reads none of the omitted columns
    return bakedStatsFor(campaignId, rows as CharacterFromPrisma[]);
}

const WORLD_PREVIEW_SELECT = { id: true, name: true, imageUrl: true } as const;

export async function sourceUpdateState(
    campaignId: string
): Promise<{ sourceVersion: number; hasUpdates: boolean } | null> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: {
            createdFromId: true,
            baseSourceId: true,
            baseVersion: true,
            sourceSync: {
                select: { sourceCampaignId: true, sourceVersion: true },
            },
        },
    });

    const baseVersion = campaign?.baseVersion ?? null;

    const layered = campaign?.baseSourceId && baseVersion !== null;

    const sourceId = layered ? campaign.baseSourceId : campaign?.createdFromId;

    if (!sourceId) return null;

    const source = await prisma.campaign.findUnique({
        where: { id: sourceId },
        select: { contentVersion: true },
    });

    if (!source) return null;

    if (layered)
        return {
            sourceVersion: source.contentVersion,
            hasUpdates:
                ((await latestPublishedVersion(prisma, sourceId)) ?? 0) >
                baseVersion,
        };

    const sync = campaign?.sourceSync;

    const syncedVersion =
        sync?.sourceCampaignId === sourceId ? sync.sourceVersion : null;

    return {
        sourceVersion: source.contentVersion,
        hasUpdates:
            syncedVersion === null || source.contentVersion > syncedVersion,
    };
}

type SceneRow = {
    id: string;
    title: string;
    subtitle: string | null;
    status: string;
    playedAt: Date | null;
    sectionIds: string[];
    titles: string[];
    playedIds: string[];
};

// section ids/titles/flags are extracted in SQL so the large scene content never leaves the DB
async function readLastScene(
    campaignId: string
): Promise<DmDashboardData['latestSession']> {
    const [row] = await prisma.$queryRaw<SceneRow[]>`
        SELECT p.id, p.title, p.subtitle, p.status, p."playedAt",
            COALESCE(jsonb_path_query_array(p.content, '$.sections[*].id'), '[]'::jsonb) AS "sectionIds",
            COALESCE(jsonb_path_query_array(p.content, '$.sections[*].title'), '[]'::jsonb) AS titles,
            COALESCE(jsonb_path_query_array(p.content, '$.sections[*] ? (@.played == true).id'), '[]'::jsonb) AS "playedIds"
        FROM scenario_pages p
        WHERE p."campaignId" = ${campaignId}
            AND p.kind = 'scene'
            AND (p.status = 'played' OR jsonb_path_exists(p.content, '$.sections[*] ? (@.played == true)'))
        ORDER BY COALESCE(p."playedAt", p."updatedAt") DESC
        LIMIT 1`;

    if (!row) return null;

    const played = new Set(row.playedIds);

    const chapters = row.sectionIds.map((id, index) => ({
        id,
        title: row.titles[index] ?? '',
    }));

    const lastIndex = chapters.findLastIndex((chapter) =>
        played.has(chapter.id)
    );

    const next =
        chapters.find(
            (chapter, index) => index > lastIndex && !played.has(chapter.id)
        ) ?? chapters.find((chapter) => !played.has(chapter.id));

    return {
        id: row.id,
        title: row.title,
        subtitle: row.subtitle,
        playedAt: row.playedAt?.toISOString() ?? null,
        lastChapter: lastIndex >= 0 ? chapters[lastIndex] : null,
        nextChapter: next ?? null,
    };
}

type GameSessionRow = {
    id: string;
    name: string;
    startedAt: Date;
    endedAt: Date;
    headline: SessionHeadline | null;
};

async function readLastGameSession(
    campaignId: string
): Promise<DmDashboardData['lastGameSession']> {
    const [row] = await prisma.$queryRaw<GameSessionRow[]>`
        SELECT id, name, "startedAt", "endedAt", summary->'headline' AS headline
        FROM world_sessions
        WHERE "campaignId" = ${campaignId} AND "endedAt" IS NOT NULL
        ORDER BY "endedAt" DESC
        LIMIT 1`;

    if (!row) return null;

    return {
        id: row.id,
        name: row.name,
        startedAt: row.startedAt.toISOString(),
        endedAt: row.endedAt.toISOString(),
        headline: row.headline,
    };
}

export async function readDmDashboard(
    campaignId: string,
    rules: Ruleset
): Promise<DmDashboardData> {
    const [
        pendingDrafts,
        scenarioPages,
        battles,
        update,
        party,
        worldMap,
        playedScene,
        lastGameSession,
    ] = await Promise.all([
        prisma.character.count({
            where: { campaignId, status: CharacterStatus.PENDING },
        }),
        prisma.scenarioPage.findMany({
            where: {
                campaignId,
                kind: 'scene',
                status: { in: ['draft', 'ready'] },
            },
            orderBy: { updatedAt: 'desc' },
            take: 3,
            select: { id: true, title: true },
        }),
        prisma.battleScene.findMany({
            where: {
                campaignId,
                ownerUserId: null,
                status: { in: [BattleStatus.PREPARED, BattleStatus.ACTIVE] },
            },
            orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
            take: 3,
            select: { id: true, name: true, status: true },
        }),
        sourceUpdateState(campaignId),
        prisma.character.findMany({
            where: {
                campaignId,
                type: CharacterType.PLAYER,
                status: CharacterStatus.ACTIVE,
            },
            orderBy: [{ level: 'desc' }, { name: 'asc' }],
            select: HERO_SELECT,
        }),
        prisma.worldMap.findFirst({
            where: ROOT_WORLD_MAP(campaignId),
            orderBy: { createdAt: 'asc' },
            select: WORLD_PREVIEW_SELECT,
        }),
        readLastScene(campaignId),
        readLastGameSession(campaignId),
    ]);

    const built = await builtStatsFor(
        campaignId,
        party.map((row) => row.id)
    );

    return {
        pendingDrafts,
        scenarioPages,
        battles: battles as DmDashboardData['battles'],
        sourceUpdate: update?.hasUpdates
            ? { sourceVersion: update.sourceVersion }
            : null,
        latestSession: playedScene,
        lastGameSession,
        party: party.map((row) => withFigures(row, rules, built.get(row.id))),
        worldMap,
    };
}

const findActiveParticipant = (campaignId: string, heroId: string) =>
    prisma.battleParticipant.findFirst({
        where: {
            sourceId: heroId,
            sourceType: ParticipantSourceType.CHARACTER,
            battle: { campaignId, status: BattleStatus.ACTIVE },
        },
        orderBy: { battle: { createdAt: 'desc' } },
        select: { battleId: true, currentHp: true, maxHp: true, tempHp: true },
    });

/** Navigation needs only these two facts, not the whole hero card */
export const readPlayerNavState = cache(async function readPlayerNavState(
    campaignId: string,
    userId: string
): Promise<{ hasWorld: boolean; activeBattleId?: string }> {
    const [hasWorld, hero] = await Promise.all([
        prisma.worldMap
            .count({ where: ROOT_WORLD_MAP(campaignId) })
            .then((n) => n > 0),
        prisma.character.findFirst({
            where: {
                campaignId,
                controlledBy: userId,
                type: CharacterType.PLAYER,
            },
            orderBy: { createdAt: 'desc' },
            select: { id: true },
        }),
    ]);

    const participant = hero
        ? await findActiveParticipant(campaignId, hero.id)
        : null;

    return { hasWorld, activeBattleId: participant?.battleId };
});

export async function readPlayerDashboard(
    campaignId: string,
    userId: string,
    rules: Ruleset
): Promise<PlayerDashboardData> {
    const [map, revealRows, stored] = await Promise.all([
        prisma.worldMap.findFirst({
            where: ROOT_WORLD_MAP(campaignId),
            orderBy: { createdAt: 'asc' },
            select: {
                ...WORLD_PREVIEW_SELECT,
                fogEnabled: true,
                width: true,
                height: true,
                revealRadius: true,
            },
        }),
        prisma.worldReveal.findMany({
            where: {
                map: ROOT_WORLD_MAP(campaignId),
                character: { controlledBy: userId },
            },
            select: { shape: true },
        }),
        prisma.character.findFirst({
            where: {
                campaignId,
                controlledBy: userId,
                type: CharacterType.PLAYER,
            },
            orderBy: { createdAt: 'desc' },
            select: {
                ...HERO_SELECT,
                status: true,
                reviewNote: true,
                seenLevel: true,
            },
        }),
    ]);

    const worldMap = map && {
        id: map.id,
        name: map.name,
        imageUrl: map.imageUrl,
        ...(map.fogEnabled && {
            fog: {
                width: map.width,
                height: map.height,
                radius: map.revealRadius,
                shapes: revealRows.map((r) => r.shape as RevealShape),
            },
        }),
    };

    if (!stored) return { hero: null, activeBattle: null, worldMap };

    const [built, participant] = await Promise.all([
        builtStatsFor(campaignId, [stored.id]),
        findActiveParticipant(campaignId, stored.id),
    ]);

    const hero = withFigures(stored, rules, built.get(stored.id));

    return {
        hero,
        worldMap,
        activeBattle: participant
            ? {
                  battleId: participant.battleId,
                  hp: {
                      current: participant.currentHp,
                      max: participant.maxHp,
                      temp: participant.tempHp,
                  },
              }
            : null,
    };
}

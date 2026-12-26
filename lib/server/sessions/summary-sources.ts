import 'server-only';
import {
    CharacterLogKind,
    type CharacterLogKindValue,
} from '@/lib/constants/characters/log';
import { prisma } from '@/lib/db';
import type { SessionSources } from '@/lib/utils/sessions/summary';
import type { SessionStartState } from '@/types/campaign/sessions';

type Window = { start: Date; end: Date };

export const SUMMARY_LOG_KINDS: readonly CharacterLogKindValue[] = [
    CharacterLogKind.XP,
    CharacterLogKind.ADVANCE,
    CharacterLogKind.BATTLE_RESULT,
];

export const isSummaryLogKind = (kind: string): kind is CharacterLogKindValue =>
    (SUMMARY_LOG_KINDS as readonly string[]).includes(kind);

type EventRow = {
    battleId: string;
    type: string;
    crit: boolean;
    downedNames: string[];
    createdAt: Date;
};

type ResultRow = { battleId: string; result: string };

type InventoryRow = {
    characterId: string;
    kind: string;
    itemName: string | null;
    qty: number;
    createdAt: Date;
};

type SceneRow = {
    id: string;
    title: string;
    playedAt: Date | null;
    sections: { id: string; title: string; played: boolean }[];
};

// `details`/`resultText` are never selected: only booleans and names are extracted in SQL
const loadEvents = (battleIds: string[], w: Window): Promise<EventRow[]> =>
    battleIds.length === 0
        ? Promise.resolve([])
        : prisma.$queryRaw<EventRow[]>`
            SELECT * FROM (
                SELECT e."battleId", e.type,
                    COALESCE((e.details->'actionDetails'->>'isCritical')::boolean, false) AS crit,
                    COALESCE(jsonb_path_query_array(e."hpChanges", '$[*] ? (@.newHp <= 0 && @.oldHp > 0).participantName'), '[]'::jsonb) AS "downedNames",
                    e."createdAt"
                FROM battle_events e
                WHERE e."battleId" = ANY(${battleIds}::text[])
                    AND e."createdAt" >= ${w.start}
                    AND e."createdAt" < ${w.end}
                    AND e."cancelledAt" IS NULL
            ) x
            WHERE x.crit OR jsonb_array_length(x."downedNames") > 0`;

const loadResults = (battleIds: string[]): Promise<ResultRow[]> =>
    battleIds.length === 0
        ? Promise.resolve([])
        : prisma.$queryRaw<ResultRow[]>`
            SELECT DISTINCT ON (e."battleId") e."battleId", e.details->'actionDetails'->>'battleResult' AS result
            FROM battle_events e
            WHERE e."battleId" = ANY(${battleIds}::text[])
                AND e.type = 'end_turn'
                AND e."cancelledAt" IS NULL
                AND e.details->'actionDetails'->>'battleResult' IS NOT NULL
            ORDER BY e."battleId", e.seq DESC`;

async function loadBattles(campaignId: string, w: Window) {
    const rows = await prisma.battleScene.findMany({
        where: {
            campaignId,
            ownerUserId: null,
            startedAt: { lt: w.end },
            OR: [{ completedAt: null }, { completedAt: { gte: w.start } }],
        },
        select: {
            id: true,
            name: true,
            status: true,
            currentRound: true,
            startedAt: true,
            completedAt: true,
        },
    });

    const carried = rows
        .filter(
            (b) =>
                b.completedAt === null &&
                b.startedAt !== null &&
                b.startedAt < w.start
        )
        .map((b) => b.id);

    // an abandoned battle from long ago is noise unless something happened in it during the window
    const touched = carried.length
        ? new Set(
              (
                  await prisma.battleEvent.groupBy({
                      by: ['battleId'],
                      where: {
                          battleId: { in: carried },
                          createdAt: { gte: w.start, lt: w.end },
                          cancelledAt: null,
                      },
                  })
              ).map((r) => r.battleId)
          )
        : new Set<string>();

    return rows.filter((b) => !carried.includes(b.id) || touched.has(b.id));
}

const loadInventory = (campaignId: string, w: Window) =>
    prisma.$queryRaw<InventoryRow[]>`
        SELECT l."characterId", l.kind, l.delta->>'item' AS "itemName",
            CASE WHEN l.delta->>'qty' ~ '^-?[0-9]+$' THEN (l.delta->>'qty')::int ELSE 0 END AS qty,
            l."createdAt"
        FROM inventory_log l
        WHERE l."campaignId" = ${campaignId}
            AND l."createdAt" >= ${w.start}
            AND l."createdAt" < ${w.end}
            AND l.kind = 'item_add'`;

const loadScenes = (campaignId: string, w: Window) =>
    prisma.$queryRaw<SceneRow[]>`
        SELECT p.id, p.title, p."playedAt",
            COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                    'id', s->>'id',
                    'title', s->>'title',
                    'played', COALESCE((s->>'played')::boolean, false)))
                FROM jsonb_path_query(p.content, '$.sections[*]') s
            ), '[]'::jsonb) AS sections
        FROM scenario_pages p
        WHERE p."campaignId" = ${campaignId}
            AND p.kind = 'scene'
            AND ((p."playedAt" >= ${w.start} AND p."playedAt" < ${w.end})
                OR (p."updatedAt" >= ${w.start} AND p."updatedAt" < ${w.end}))`;

const loadQuests = (campaignId: string) =>
    prisma.quest.findMany({
        where: { campaignId },
        select: {
            id: true,
            title: true,
            status: true,
            visible: true,
            objectives: {
                select: {
                    id: true,
                    title: true,
                    completed: true,
                    visible: true,
                },
            },
        },
    });

async function loadTravel(campaignId: string, w: Window, sessionId?: string) {
    const inWindow = { gte: w.start, lt: w.end };

    const rows = await prisma.worldTravelLog.findMany({
        where: {
            campaignId,
            OR: [
                { createdAt: inWindow },
                ...(sessionId ? [{ sessionId }] : []),
            ],
        },
        select: { kind: true, rest: true, toMarkerId: true, createdAt: true },
    });

    const markerIds = [
        ...new Set(rows.flatMap((r) => (r.toMarkerId ? [r.toMarkerId] : []))),
    ];

    const markers = markerIds.length
        ? await prisma.worldMarker.findMany({
              where: { id: { in: markerIds } },
              select: { id: true, name: true },
          })
        : [];

    const names = new Map(markers.map((m) => [m.id, m.name]));

    return rows.map((r) => ({
        kind: r.kind,
        rest: r.rest !== 'none',
        placeName: r.toMarkerId ? (names.get(r.toMarkerId) ?? null) : null,
        createdAt: r.createdAt,
    }));
}

export async function loadSessionSources(
    campaignId: string,
    window: Window,
    startState: SessionStartState | null,
    sessionId?: string
): Promise<SessionSources> {
    const inWindow = { gte: window.start, lt: window.end };

    const [battles, characterLogs, inventory, travel, quests, scenes] =
        await Promise.all([
            loadBattles(campaignId, window),
            prisma.characterLog.findMany({
                where: {
                    campaignId,
                    createdAt: inWindow,
                    kind: { in: [...SUMMARY_LOG_KINDS] },
                },
                select: {
                    characterId: true,
                    kind: true,
                    data: true,
                    createdAt: true,
                },
            }),
            loadInventory(campaignId, window),
            loadTravel(campaignId, window, sessionId),
            startState ? loadQuests(campaignId) : Promise.resolve([]),
            loadScenes(campaignId, window),
        ]);

    const battleIds = battles.map((b) => b.id);

    const completedIds = battles
        .filter((b) => b.completedAt !== null)
        .map((b) => b.id);

    const characterIds = [
        ...new Set([
            ...characterLogs.map((l) => l.characterId),
            ...inventory.map((i) => i.characterId),
        ]),
    ];

    const [events, results, characters] = await Promise.all([
        loadEvents(battleIds, window),
        loadResults(completedIds),
        characterIds.length
            ? prisma.character.findMany({
                  where: { id: { in: characterIds } },
                  select: { id: true, name: true },
              })
            : Promise.resolve([]),
    ]);

    const nameOf = new Map(characters.map((c) => [c.id, c.name]));

    const verdict = new Map(results.map((r) => [r.battleId, r.result]));

    return {
        battles: battles.map((b) => {
            const result = verdict.get(b.id);

            return {
                id: b.id,
                name: b.name,
                status: b.status,
                currentRound: b.currentRound,
                startedAt: b.startedAt,
                completedAt: b.completedAt,
                winner:
                    result === 'victory'
                        ? 'party'
                        : result === 'defeat'
                          ? 'enemies'
                          : null,
            };
        }),
        battleEvents: events,
        characterLogs: characterLogs.map((l) => ({
            characterId: l.characterId,
            characterName: nameOf.get(l.characterId) ?? '',
            kind: l.kind,
            data: (l.data ?? {}) as Record<string, unknown>,
            createdAt: l.createdAt,
        })),
        inventory: inventory.map((i) => ({
            ...i,
            characterName: nameOf.get(i.characterId),
        })),
        travel,
        quests,
        scenes,
        startState,
    };
}


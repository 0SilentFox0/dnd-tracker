import { Prisma } from '@prisma/client';

import { eventToBattleAction } from './event-mapping';
import type { SnapshotState } from './snapshot-state';
import { joinParticipant, splitParticipant } from './split-participant';
import type {
    BattleDb,
    LoadedBattle,
    ParticipantSnapshot,
    StoredBattleEvent,
} from './types';

import { BATTLE_LOG_RECENT_EVENTS } from '@/lib/constants/battle';
import { KNOWLEDGE_EVENT_TYPES } from '@/lib/utils/battle/view/redaction/knowledge';
import { fromJson } from '@/lib/utils/common/records/json';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

const EVENT_SELECT = {
    seq: true,
    round: true,
    type: true,
    actorId: true,
    targets: true,
    details: true,
    hpChanges: true,
    resultText: true,
    createdAt: true,
    cancelledAt: true,
} as const satisfies Prisma.BattleEventSelect;

type EventRow = Prisma.BattleEventGetPayload<{ select: typeof EVENT_SELECT }>;

function toActions(rows: EventRow[], battleId: string): BattleAction[] {
    return rows.map((r) =>
        eventToBattleAction(fromJson<StoredBattleEvent>(r), battleId, {
            createdAt: r.createdAt,
            cancelledAt: r.cancelledAt,
        })
    );
}

export async function loadRecentEvents(
    db: BattleDb,
    battleId: string,
    limit = BATTLE_LOG_RECENT_EVENTS
): Promise<BattleAction[]> {
    const rows = await db.battleEvent.findMany({
        where: { battleId, cancelledAt: null },
        orderBy: { seq: 'desc' },
        take: limit,
        select: EVENT_SELECT,
    });

    return toActions(rows.reverse(), battleId);
}

export async function loadEventsBefore(
    db: BattleDb,
    battleId: string,
    page: { before: number; limit: number }
): Promise<{ events: BattleAction[]; hasMore: boolean }> {
    const rows = await db.battleEvent.findMany({
        where: { battleId, cancelledAt: null, seq: { lt: page.before } },
        orderBy: { seq: 'desc' },
        take: page.limit + 1,
        select: EVENT_SELECT,
    });

    return {
        events: toActions(rows.slice(0, page.limit).reverse(), battleId),
        hasMore: rows.length > page.limit,
    };
}

export async function loadAllEvents(
    db: BattleDb,
    battleId: string
): Promise<BattleAction[]> {
    const rows = await db.battleEvent.findMany({
        where: { battleId, cancelledAt: null },
        orderBy: { seq: 'asc' },
        select: {
            seq: true,
            round: true,
            type: true,
            actorId: true,
            hpChanges: true,
            details: true,
        },
    });

    return rows.map((r) =>
        eventToBattleAction(
            fromJson<StoredBattleEvent>({
                ...r,
                targets: [],
                resultText: '',
            }),
            battleId
        )
    );
}

export async function loadSnapshotsFrom(
    db: BattleDb,
    battleId: string,
    seq: number
): Promise<Array<{ seq: number; state: SnapshotState }>> {
    const start = await db.battleSnapshot.findFirst({
        where: { battleId, seq: { lte: seq } },
        orderBy: { seq: 'desc' },
        select: { seq: true },
    });

    if (!start) return [];

    const rows = await db.battleSnapshot.findMany({
        where: { battleId, seq: { gte: start.seq } },
        orderBy: { seq: 'asc' },
    });

    return rows.map((r) => ({
        seq: r.seq,
        state: fromJson<SnapshotState>(r.state),
    }));
}

export function restoreParticipantsAt(
    snapshots: Array<{ seq: number; state: SnapshotState }>,
    current: LoadedBattle
): { participants: BattleParticipant[]; pending: BattleParticipant[] } {
    const [first] = snapshots;

    const currentHeavy = new Map<string, ParticipantSnapshot>();

    [...current.participants, ...current.pending].forEach((p, i) => {
        currentHeavy.set(
            p.basicInfo.id,
            splitParticipant(p, { orderIndex: i, isPending: false }).snapshot
        );
    });

    const heavyAt = (id: string): ParticipantSnapshot | undefined => {
        for (const { state } of snapshots) {
            const changed = state.changedSnapshots?.[id];

            if (changed) return changed;

            const removed = state.removed?.find((r) => r.columns.id === id);

            if (removed) return removed.snapshot;
        }

        return currentHeavy.get(id);
    };

    const restored = first.state.participants.flatMap(({ columns, state }) => {
        const snapshot = heavyAt(columns.id);

        if (!snapshot) return [];

        return [
            {
                isPending: columns.isPending,
                orderIndex: columns.orderIndex,
                p: joinParticipant(
                    { columns, state, snapshot, snapshotHash: '' },
                    current.scene.id
                ),
            },
        ];
    });

    const byOrder = (a: { orderIndex: number }, b: { orderIndex: number }) =>
        a.orderIndex - b.orderIndex;

    return {
        participants: restored
            .filter((r) => !r.isPending)
            .sort(byOrder)
            .map((r) => r.p),
        pending: restored
            .filter((r) => r.isPending)
            .sort(byOrder)
            .map((r) => r.p),
    };
}

type KnowledgeEvent = Pick<
    StoredBattleEvent,
    'seq' | 'round' | 'type' | 'actorId' | 'targets' | 'details'
>;

const KNOWLEDGE_CACHE_LIMIT = 16;

/** Events never change once written (a rollback only cancels them), so each is read once by an instance */
const knownEvents = new Map<string, Map<string, BattleAction>>();

/**
 * Only what the knowledge of a target is made of: attacks with a total that hit or missed on their own, and the
 * damage steps the target's side added. Every live event is named, its content sent when it is new here.
 */
export async function loadKnowledgeEvents(
    db: BattleDb,
    battleId: string
): Promise<BattleAction[]> {
    const known = knownEvents.get(battleId) ?? new Map<string, BattleAction>();

    const rows = await db.$queryRaw<
        { id: string; event: KnowledgeEvent | null }[]
    >(Prisma.sql`
    SELECT e.id,
      CASE WHEN e.id = ANY(${[...known.keys()]}::text[]) THEN NULL ELSE jsonb_build_object(
        'seq', e.seq,
        'round', e.round,
        'type', e.type,
        'actorId', e."actorId",
        'targets', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object('participantId', t -> 'participantId')), '[]'::jsonb)
          FROM jsonb_array_elements(CASE WHEN jsonb_typeof(e.targets) = 'array' THEN e.targets ELSE '[]'::jsonb END) t
        ),
        'details', jsonb_strip_nulls(jsonb_build_object(
          'actorName', e.details -> 'actorName',
          'actionDetails', jsonb_build_object(
            'totalAttackValue', e.details -> 'actionDetails' -> 'totalAttackValue',
            'isHit', e.details -> 'actionDetails' -> 'isHit',
            'isCritical', e.details -> 'actionDetails' -> 'isCritical',
            'isCriticalFail', e.details -> 'actionDetails' -> 'isCriticalFail',
            'damageSteps', traits.steps
          )
        ))
      ) END AS event
    FROM battle_events e
    CROSS JOIN LATERAL (
      SELECT jsonb_object_agg(of_target.key, of_target.steps) AS steps
      FROM (
        SELECT d.key, jsonb_agg(step.value ORDER BY step.n) AS steps
        FROM jsonb_each(CASE WHEN jsonb_typeof(e.details -> 'actionDetails' -> 'damageSteps') = 'object'
               THEN e.details -> 'actionDetails' -> 'damageSteps' ELSE '{}'::jsonb END) d,
             jsonb_array_elements(CASE WHEN jsonb_typeof(d.value) = 'array' THEN d.value ELSE '[]'::jsonb END)
               WITH ORDINALITY AS step(value, n)
        WHERE step.value ->> 'side' = 'target'
        GROUP BY d.key
      ) of_target
    ) traits
    WHERE e."battleId" = ${battleId} AND e."cancelledAt" IS NULL
      AND e.type IN (${Prisma.join(KNOWLEDGE_EVENT_TYPES)})
      AND (
        traits.steps IS NOT NULL
        OR (
          jsonb_typeof(e.details -> 'actionDetails' -> 'totalAttackValue') = 'number'
          AND jsonb_typeof(e.details -> 'actionDetails' -> 'isHit') = 'boolean'
          AND COALESCE(e.details -> 'actionDetails' ->> 'isCritical', 'false') <> 'true'
          AND COALESCE(e.details -> 'actionDetails' ->> 'isCriticalFail', 'false') <> 'true'
        )
      )
    ORDER BY e.seq ASC
  `);

    const live = new Map(
        rows.flatMap(({ id, event }) => {
            const action = event
                ? eventToBattleAction(
                      fromJson<StoredBattleEvent>({
                          ...event,
                          hpChanges: [],
                          resultText: '',
                      }),
                      battleId
                  )
                : known.get(id);

            return action ? [[id, action] as const] : [];
        })
    );

    knownEvents.delete(battleId);
    knownEvents.set(battleId, live);

    if (knownEvents.size > KNOWLEDGE_CACHE_LIMIT)
        knownEvents.delete(knownEvents.keys().next().value as string);

    return [...live.values()];
}

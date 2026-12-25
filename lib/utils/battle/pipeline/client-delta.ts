import { mapChange } from './map-change';
import { publicPending } from './public-pending';

import { BattleStatus } from '@/lib/constants/battle';
import { diffMapState } from '@/lib/utils/battle/map-storage/effective-map';
import {
    clientMapOf,
    persistedMap,
} from '@/lib/utils/battle/map-storage/persisted-map';
import type { BattleMeta, BattleSceneState } from '@/lib/utils/battle/store';
import {
    buildParticipantPatch,
    FULL_PARTICIPANT,
    isToldByPatch,
} from '@/lib/utils/battle/store';
import { planHolds } from '@/lib/utils/battle/turn/victory';
import type { BattleKnowledge } from '@/lib/utils/battle/view/knowledge';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { columnMirror } from '@/lib/utils/rules/systems/participant-columns';
import type { BattleParticipantPatch, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type {
    BattleMapConfig,
    BattleMapRef,
    BattleMapState,
} from '@/types/battle-grid';
import type { BattlePlan } from '@/types/battle-plan';

const ids = (list: BattleParticipant[]) => list.map((p) => p.basicInfo.id);

const sameIds = (a: string[], b: string[]) =>
    a.length === b.length && a.every((id, i) => id === b[i]);

const jsonSame = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);

function planDeltaOf(
    before: BattlePlan | null | undefined,
    plan: BattlePlan | null | undefined
): Pick<ClientBattleDelta, 'plan' | 'planState'> {
    if (plan === undefined || plan === before) return {};

    if (plan && before && jsonSame(plan.triggers, before.triggers))
        return jsonSame(plan.state, before.state)
            ? {}
            : { planState: plan.state };

    return { plan };
}

const mapById =
    (view: (p: BattleParticipant) => BattleParticipant) =>
    (list: BattleParticipant[]) =>
        new Map(list.map((p) => [p.basicInfo.id, view(p)]));

function patchOf(
    old: BattleParticipant | undefined,
    p: BattleParticipant,
    snapshotChanged: boolean
): BattleParticipantPatch | typeof FULL_PARTICIPANT | null {
    // a changed side/owner flips what a viewer may see, so the cache must not keep the old projection
    if (
        !old ||
        old.basicInfo.side !== p.basicInfo.side ||
        old.basicInfo.controlledBy !== p.basicInfo.controlledBy
    )
        return FULL_PARTICIPANT;

    const changes = buildParticipantPatch(old, p);

    // the snapshot column changed: a patch tells it only when all that differs is patched
    return snapshotChanged && !(changes && isToldByPatch(old, p))
        ? FULL_PARTICIPANT
        : changes;
}

export function buildClientDelta(args: {
    before: {
        scene: BattleSceneState;
        meta: BattleMeta;
        participants: BattleParticipant[];
        pending: BattleParticipant[];
    };
    after: BattleSceneState;
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    stored: BattleParticipant[];
    fullIds: string[];
    log: BattleAction[];
    cancelledFrom?: number;
    knowledge?: BattleKnowledge;
    map?: BattleMapConfig | null;
    mapState?: BattleMapState | null;
    mapRef?: BattleMapRef;
    plan?: BattlePlan | null;
}): ClientBattleDelta {
    const {
        before,
        after,
        participants,
        pending,
        log,
        cancelledFrom,
        knowledge,
        map,
        plan,
    } = args;

    const mapState =
        args.mapState === undefined ? before.meta.mapState : args.mapState;

    const stateDelta =
        args.mapState === undefined
            ? null
            : diffMapState(before.meta.mapState, mapState);

    const mirror = columnMirror(before.meta.rules);

    const byId = mapById(mirror);

    const storedById = byId(args.stored);

    const full = new Set(args.fullIds);

    const previous = byId(before.participants);

    const upserted: BattleParticipant[] = [];

    const patched: BattleParticipantPatch[] = [];

    for (const { basicInfo } of participants) {
        const p = storedById.get(basicInfo.id);

        if (!p) continue;

        const old = previous.get(p.basicInfo.id);

        const patch = patchOf(
            previous.get(basicInfo.id),
            p,
            full.has(basicInfo.id)
        );

        if (patch === FULL_PARTICIPANT) upserted.push(p);
        else if (patch) patched.push(patch);
    }

    const afterIds = new Set([...ids(participants), ...ids(pending)]);

    const beforeOrder = ids(before.participants);

    const afterOrder = ids(participants);

    const beforePending = ids(before.pending);

    const pendingChanged =
        !sameIds(beforePending, ids(pending)) ||
        pending.some((p) => storedById.has(p.basicInfo.id));

    const previousPending = byId(before.pending);

    const storedPending = pending.map(
        (p) =>
            storedById.get(p.basicInfo.id) ??
            previousPending.get(p.basicInfo.id) ??
            mirror(p)
    );

    return {
        battleId: after.id,
        version: after.version,
        scene: {
            status: after.status,
            round: after.round,
            turnIndex: after.turnIndex,
            pendingChoice: publicPending(after.pendingChoice),
            ...(after.turnStartedAt &&
                after.turnStartedAt.getTime() !==
                    before.scene.turnStartedAt?.getTime() && {
                    turnStartedAt: after.turnStartedAt.toISOString(),
                }),
            ...(!jsonEqual(
                before.scene.sceneState ?? null,
                after.sceneState ?? null
            ) && { system: after.sceneState ?? null }),
            ...(after.startedAt
                ? { startedAt: after.startedAt.toISOString() }
                : before.scene.startedAt && { startedAt: null }),
            ...(after.completedAt
                ? { completedAt: after.completedAt.toISOString() }
                : before.scene.completedAt && { completedAt: null }),
            ...(map !== undefined &&
                mapChange(
                    clientMapOf(before.meta),
                    map && persistedMap(before.meta, map, mapState)
                )),
            ...(stateDelta && { mapState: stateDelta }),
            ...(args.mapRef && { mapRef: args.mapRef }),
            ...(plan !== undefined &&
                planHolds(plan) !== planHolds(before.meta.plan) && {
                    planHold: planHolds(plan),
                }),
        },
        upserted,
        ...(patched.length > 0 && { patched }),
        removed: [...beforeOrder, ...beforePending].filter(
            (id) => !afterIds.has(id)
        ),
        ...(!sameIds(beforeOrder, afterOrder) && { order: afterOrder }),
        ...(pendingChanged && { pending: storedPending }),
        ...(after.status === BattleStatus.PREPARED && {
            setup: before.meta.setup,
        }),
        log,
        ...planDeltaOf(before.meta.plan, plan),
        ...(cancelledFrom !== undefined && { cancelledFrom }),
        ...(knowledge && { knowledge }),
    };
}

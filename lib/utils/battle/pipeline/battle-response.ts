import { PUSHER_DELTA_LIMIT_BYTES } from './limits';
import { publicPending, redactPendingForPlayers } from './public-pending';

import { BattleStatus } from '@/lib/constants/battle';
import { CampaignRole } from '@/lib/constants/campaigns';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import {
    battleChannelName,
    battleDmChannelName,
    userChannelName,
} from '@/lib/pusher/channels';
import {
    type FogContext,
    fogHiddenForPlayers,
    withoutPosition,
} from '@/lib/utils/battle/fog/participant-visibility';
import { clientMapOf } from '@/lib/utils/battle/map-storage/persisted-map';
import { publicMap, reserveOf } from '@/lib/utils/battle/participant/reserve';
import {
    crossesPrepared,
    preparedDeltaForPlayer,
    preparedSceneForPlayer,
} from '@/lib/utils/battle/pipeline/prepared-view';
import type { BattleSceneState, LoadedBattle } from '@/lib/utils/battle/store';
import {
    checkVictoryConditions,
    planHolds,
} from '@/lib/utils/battle/turn/victory';
import {
    redactParticipantsForViewer,
    redactPatchesForViewer,
    redactPendingForViewer,
} from '@/lib/utils/battle/view/redact-participants';
import {
    alwaysSeesEnemyStats,
    PLAYER_VIEWER,
    redactLogForPlayers,
    type Viewer,
} from '@/lib/utils/battle/view/visibility';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type {
    BattleRefetchSignal,
    BattleScene,
    ClientBattleDelta,
} from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';

export interface BattleResponseView {
    isDM?: boolean;
    userId?: string;
}

export function viewerOf(
    view: BattleResponseView,
    participants: BattleParticipant[]
): Viewer {
    const { userId = null } = view;

    return {
        userId,
        isDM: Boolean(view.isDM),
        readOnly: true,
        canSeeEnemyHp:
            userId !== null && alwaysSeesEnemyStats(participants, userId),
    };
}

export interface PusherMessage {
    channel: string;
    event: string;
    payload: unknown;
}

export interface DeltaFog {
    before: FogContext;
    after: FogContext;
    beforeParticipants: BattleParticipant[];
}

export const fogContextOf = (
    meta: Pick<LoadedBattle['meta'], 'map' | 'mapState'>
): FogContext => ({ map: meta.map, fog: meta.mapState?.fog });

function fogFilterDelta(
    delta: ClientBattleDelta,
    fog: DeltaFog,
    participants: BattleParticipant[]
): ClientBattleDelta {
    const hidden = fogHiddenForPlayers(fog.after, participants);

    const hiddenBefore = fogHiddenForPlayers(
        fog.before,
        fog.beforeParticipants
    );

    if (!hidden.size && !hiddenBefore.size) return delta;

    const upsertedIds = new Set(delta.upserted.map((p) => p.basicInfo.id));

    const flipped = participants.filter(
        (p) =>
            hidden.has(p.basicInfo.id) !== hiddenBefore.has(p.basicInfo.id) &&
            !upsertedIds.has(p.basicInfo.id)
    );

    const upserted = [...delta.upserted, ...flipped].map((p) =>
        hidden.has(p.basicInfo.id) ? withoutPosition(p) : p
    );

    const patched = delta.patched?.map((patch) =>
        hidden.has(patch.id) ? withoutPosition(patch) : patch
    );

    const same =
        !flipped.length &&
        upserted.every((p, i) => p === delta.upserted[i]) &&
        (!patched || patched.every((p, i) => p === delta.patched?.[i]));

    return same ? delta : { ...delta, upserted, ...(patched && { patched }) };
}

function mapFields(meta: LoadedBattle['meta'], hide?: boolean) {
    const { mapRef, mapState } = meta;

    const map = clientMapOf(meta);

    return {
        map: hide ? publicMap(map) : map,
        ...(mapRef && { mapRef }),
        ...(mapState && { mapState }),
    };
}

function fogRedacted(
    participants: BattleParticipant[],
    viewer: Viewer,
    meta: Pick<LoadedBattle['meta'], 'map' | 'mapState'>
): BattleParticipant[] {
    if (viewer.isDM) return participants;

    const hidden = fogHiddenForPlayers(fogContextOf(meta), participants);

    if (!hidden.size) return participants;

    return participants.map((p) =>
        hidden.has(p.basicInfo.id) ? withoutPosition(p) : p
    );
}

export function toBattleResponse(
    loaded: Pick<LoadedBattle, 'meta'>,
    scene: BattleSceneState,
    participants: BattleParticipant[],
    pending: BattleParticipant[],
    log: {
        mode: 'append' | 'full';
        entries: BattleAction[];
        cancelledFrom?: number;
    },
    view?: BattleResponseView
): BattleScene {
    const { meta } = loaded;

    const hide = view && !view.isDM;

    if (hide && scene.status === BattleStatus.PREPARED)
        return preparedSceneForPlayer(scene, meta);

    const viewer = view && viewerOf(view, participants);

    return {
        id: scene.id,
        campaignId: scene.campaignId,
        name: meta.name,
        description: meta.description ?? undefined,
        status: scene.status,
        participants:
            scene.status === BattleStatus.PREPARED ? meta.setup : [],
        currentRound: scene.round,
        currentTurnIndex: scene.turnIndex,
        initiativeOrder: viewer
            ? fogRedacted(
                  redactParticipantsForViewer(viewer, participants, meta.rules),
                  viewer,
                  meta
              )
            : participants,
        ...(viewer &&
            !viewer.isDM &&
            !viewer.canSeeEnemyHp && { redacted: true as const }),
        pendingSummons: viewer
            ? redactPendingForViewer(viewer, pending, meta.rules)
            : pending,
        pendingChoice: hide
            ? redactPendingForPlayers(publicPending(scene.pendingChoice))
            : publicPending(scene.pendingChoice),
        ...(scene.sceneState && { system: scene.sceneState }),
        ...mapFields(meta, hide),
        audio: meta.audio ?? null,
        ...(view?.isDM && meta.plan && { plan: meta.plan }),
        ...(planHolds(meta.plan) && { planHold: true }),
        rules: hide ? stripPlayerHiddenRules(meta.rules) : meta.rules,
        turnTimerSeconds: meta.turnTimerSeconds ?? null,
        battleLog: log.entries,
        ...(log.mode === 'append' && { battleLogMode: 'append' as const }),
        ...(log.cancelledFrom !== undefined && {
            battleLogCancelledFrom: log.cancelledFrom,
        }),
        version: scene.version,
        createdAt: meta.createdAt.toISOString(),
        startedAt: scene.startedAt?.toISOString(),
        turnStartedAt: scene.turnStartedAt?.toISOString(),
        completedAt: scene.completedAt?.toISOString(),
        campaign: { id: scene.campaignId, friendlyFire: meta.friendlyFire },
        ...(view && {
            isDM: Boolean(view.isDM),
            userRole: view.isDM ? CampaignRole.DM : CampaignRole.PLAYER,
        }),
    };
}

export function redactDeltaForPlayers(
    delta: ClientBattleDelta,
    participants: BattleParticipant[],
    rules: Ruleset,
    viewer: Viewer = PLAYER_VIEWER,
    fog?: DeltaFog
): { delta: ClientBattleDelta; changed: boolean } {
    const sceneIn = delta.scene as ClientBattleDelta['scene'] | undefined;

    if (!viewer.isDM && sceneIn?.status === BattleStatus.PREPARED)
        return { delta: preparedDeltaForPlayer(delta), changed: true };

    const { entries, changed: logChanged } = redactLogForPlayers(delta.log, {
        participants,
        rules,
    });

    const fogged =
        fog && !viewer.isDM ? fogFilterDelta(delta, fog, participants) : delta;

    const upserted = redactParticipantsForViewer(
        viewer,
        fogged.upserted,
        rules
    );

    const patched =
        fogged.patched &&
        redactPatchesForViewer(viewer, fogged.patched, participants, rules);

    const pending =
        delta.pending && redactPendingForViewer(viewer, delta.pending, rules);

    const pendingChoice = viewer.isDM
        ? sceneIn?.pendingChoice
        : redactPendingForPlayers(sceneIn?.pendingChoice);

    const publicSceneMap = viewer.isDM ? sceneIn?.map : publicMap(sceneIn?.map);

    const sceneChanged =
        !!sceneIn &&
        (pendingChoice !== sceneIn.pendingChoice ||
            publicSceneMap !== sceneIn.map);

    const planStripped =
        !viewer.isDM &&
        (delta.plan !== undefined || delta.planState !== undefined);

    const touched =
        planStripped ||
        logChanged ||
        sceneChanged ||
        upserted !== delta.upserted ||
        patched !== delta.patched ||
        pending !== delta.pending;

    const { plan: _plan, planState: _planState, ...publicDelta } = delta;

    const projected: ClientBattleDelta = touched
        ? {
              ...(viewer.isDM ? delta : publicDelta),
              log: entries,
              upserted,
              ...(patched && { patched }),
              ...(pending && { pending }),
              ...(sceneChanged && {
                  scene: {
                      ...delta.scene,
                      pendingChoice,
                      ...(publicSceneMap !== sceneIn?.map && {
                          map: publicSceneMap,
                      }),
                  },
              }),
          }
        : delta;

    // a projection that serialises to the same payload leaks nothing and needs no dm twin
    const changed = touched && !sameDeltaPayload(delta, projected);

    return { delta: changed ? projected : delta, changed };
}

function sameDeltaPayload(a: ClientBattleDelta, b: ClientBattleDelta): boolean {
    const pick = ({
        log,
        upserted,
        patched,
        pending,
        scene,
        plan,
        planState,
    }: ClientBattleDelta) =>
        JSON.stringify([
            plan,
            planState,
            log,
            upserted,
            patched,
            pending,
            scene?.pendingChoice,
            scene?.map,
        ]);

    return pick(a) === pick(b);
}

const refetchSignal = (delta: ClientBattleDelta): BattleRefetchSignal => ({
    battleId: delta.battleId,
    version: delta.version,
    refetch: true,
    ...(delta.redacted && { redacted: true as const }),
});

function fitOrRefetch(
    delta: ClientBattleDelta
): ClientBattleDelta | BattleRefetchSignal {
    const fits =
        Buffer.byteLength(JSON.stringify(delta), 'utf8') <=
        PUSHER_DELTA_LIMIT_BYTES;

    return fits ? delta : refetchSignal(delta);
}

export function buildPusherMessages(args: {
    before: BattleSceneState;
    after: BattleSceneState;
    participants: BattleParticipant[];
    rules: Ruleset;
    pending?: BattleParticipant[];
    wasAwaiting?: boolean;
    hold?: boolean;
    delta: ClientBattleDelta;
    fog?: DeltaFog;
}): PusherMessage[] {
    const {
        before,
        after,
        participants,
        rules,
        pending = [],
        wasAwaiting = false,
        hold = false,
        delta,
        fog,
    } = args;

    const channel = battleChannelName(after.id);

    const { delta: redactedDelta, changed } = redactDeltaForPlayers(
        delta,
        participants,
        rules,
        PLAYER_VIEWER,
        fog
    );

    const crossed = crossesPrepared(before, after);

    const publicDelta: ClientBattleDelta =
        changed || crossed ? { ...redactedDelta, redacted: true } : delta;

    const messages: PusherMessage[] = [
        {
            channel,
            event: 'battle-delta',
            payload: crossed
                ? refetchSignal(publicDelta)
                : fitOrRefetch(publicDelta),
        },
    ];

    if (changed || crossed)
        messages.push({
            channel: battleDmChannelName(after.id),
            event: 'battle-delta',
            payload: fitOrRefetch(delta),
        });

    const turnMoved =
        before.round !== after.round ||
        before.turnIndex !== after.turnIndex ||
        before.status !== after.status ||
        wasAwaiting;

    const active = participants[after.turnIndex];

    const awaiting =
        checkVictoryConditions(participants, reserveOf(pending), rules, {
            hold,
        }).awaiting !== null;

    if (
        after.status === BattleStatus.ACTIVE &&
        !awaiting &&
        turnMoved &&
        active &&
        active.basicInfo.controlledBy !== CONTROLLED_BY_DM
    ) {
        messages.push({
            channel: userChannelName(active.basicInfo.controlledBy),
            event: 'turn-started',
            payload: {
                battleId: after.id,
                participantId: active.basicInfo.id,
                participantName: active.basicInfo.name,
            },
        });
    }

    return messages;
}

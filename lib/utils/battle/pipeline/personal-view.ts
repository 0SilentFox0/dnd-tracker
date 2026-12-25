import { type DeltaFog, isReadAgain, sightsOf } from './fog-filter';
import { orderForPlayer } from './player-order';

import { BattleStatus } from '@/lib/constants/battle';
import {
    mergeMapDelta,
    mergeParticipantPatch,
} from '@/lib/utils/battle/client/apply-delta';
import type { FogContext } from '@/lib/utils/battle/fog/participant-visibility';
import type { PartySight } from '@/lib/utils/battle/fog/party-sight';
import { modeGuise } from '@/lib/utils/battle/modes/engine';
import { readFrame, withoutNames } from '@/lib/utils/battle/view/nameless';
import { mapForPlayer } from '@/lib/utils/battle/view/player-map';
import { playerViewerOf } from '@/lib/utils/battle/view/visibility';
import { playerIdsOf } from '@/lib/utils/battle/vision/lookers';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { columnMirror } from '@/lib/utils/rules/systems/participant-columns';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

const PERSONAL_MAP_KEYS = ['terrain', 'spellZones', 'wallSegments'] as const;

interface Roster {
    ctx: FogContext;
    participants: BattleParticipant[];
}

/** One side of a change: the battle before it or after it */
interface Moment extends Roster {
    sight: PartySight;
}

/** Players with a hidden zone of their own */
function zoneOwners({ ctx, participants }: Roster): string[] {
    const casters = new Set(
        Object.values(ctx.map?.spellZones ?? {})
            .filter((z) => z.hidden)
            .map((z) => z.casterId)
    );

    return casters.size
        ? playerIdsOf(
              participants.filter((p) => casters.has(p.basicInfo.id)),
              ctx.dmUserIds
          )
        : [];
}

const guisedIds = ({ ctx, participants }: Roster, userId: string) =>
    modeGuise(ctx.map, participants, userId)?.ids ?? new Set<string>();

function mapTold(
    frame: ClientBattleDelta,
    was: Moment,
    now: Moment,
    userId: string
): boolean {
    const [had, has] = [was, now].map(({ ctx, sight, participants }) =>
        ctx.map
            ? mapForPlayer(ctx.map, {
                  sight,
                  participants,
                  dmUserIds: ctx.dmUserIds,
                  userId,
              })
            : null
    );

    const got =
        frame.scene.map !== undefined
            ? frame.scene.map
            : mergeMapDelta(had, frame.scene);

    return (
        got !== 'refetch' &&
        PERSONAL_MAP_KEYS.every((key) =>
            jsonEqual(got?.[key] ?? null, has?.[key] ?? null)
        )
    );
}

function guisesTold(
    frame: ClientBattleDelta,
    was: Moment,
    now: Moment,
    { userId, rules }: { userId: string; rules: Ruleset }
): boolean {
    const ids = new Set([...guisedIds(was, userId), ...guisedIds(now, userId)]);

    if (!ids.size) return true;

    const [had, has] = [was, now].map(({ ctx, sight, participants }) =>
        orderForPlayer(participants, playerViewerOf(userId, participants), {
            map: ctx.map,
            rules,
            dmUserIds: ctx.dmUserIds,
            sight,
        })
    );

    const { patched = [] } = readFrame(
        frame,
        { initiativeOrder: had, rules },
        userId
    );

    return has
        .filter((p) => ids.has(p.basicInfo.id))
        .every((p) => {
            const { id } = p.basicInfo;

            const cached = had.find((x) => x.basicInfo.id === id);

            const patch = patched.find((x) => x.id === id);

            return (
                !!cached &&
                jsonEqual(
                    patch ? mergeParticipantPatch(cached, patch) : cached,
                    p
                )
            );
        });
}

/**
 * The frame of all players when some of them know what the others do not, or take an ally for an enemy.
 * `personal` names those it leaves with a wrong scene: applied to what the player had it does not give what the player has now.
 */
export function sharedFrame(
    frame: ClientBattleDelta,
    fog: DeltaFog,
    order: BattleParticipant[],
    rules: Ruleset
): ClientBattleDelta | 'refetch' {
    const { dmUserIds } = fog.after;

    const mirror = columnMirror(rules);

    const mirrored = order.map(mirror);

    if (
        frame.scene?.status !== BattleStatus.PREPARED &&
        isReadAgain(fog, mirrored, frame.scene)
    )
        return 'refetch';

    const raw = [
        { ctx: fog.before, participants: fog.beforeParticipants },
        { ctx: fog.after, participants: order },
    ];

    const players = playerIdsOf(
        raw.flatMap((m) => m.participants),
        dmUserIds
    );

    const guised = new Set(
        raw.flatMap((m) => players.flatMap((id) => [...guisedIds(m, id)]))
    );

    const owners = new Set(raw.flatMap(zoneOwners));

    // whoever is sent whole carries his own name and stats
    if (frame.upserted.some((p) => guised.has(p.basicInfo.id)))
        return 'refetch';

    if (!guised.size && !owners.size) return frame;

    const shared = guised.size ? withoutNames(frame, order) : frame;

    const sights = sightsOf(fog, mirrored);

    const [was, now] = raw.map(({ ctx, participants }, i) => ({
        ctx,
        participants: participants.map(mirror),
        sight: i ? sights.now : sights.was,
    }));

    const personal = players.filter(
        (userId) =>
            (owners.has(userId) && !mapTold(shared, was, now, userId)) ||
            (guised.size > 0 &&
                !guisesTold(shared, was, now, { userId, rules }))
    );

    return personal.length ? { ...shared, personal } : shared;
}

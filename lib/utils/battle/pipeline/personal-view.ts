import { type DeltaFog, isReadAgain, sightsOf } from './fog-filter';

import { BattleStatus } from '@/lib/constants/battle';
import { mergeMapDelta } from '@/lib/utils/battle/client/apply-delta';
import type { FogContext } from '@/lib/utils/battle/fog/participant-visibility';
import type { PartySight } from '@/lib/utils/battle/fog/party-sight';
import { modeGuise } from '@/lib/utils/battle/modes/engine';
import { mapForPlayer } from '@/lib/utils/battle/view/redaction/player-map';
import { renamesOf } from '@/lib/utils/battle/view/rename';
import { playerIdsOf } from '@/lib/utils/battle/vision/lookers';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { columnMirror } from '@/lib/utils/rules/systems/columns/participant-columns';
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

/** Whether the change begins, ends or alters what one of the players takes a participant for */
function guiseMoved(was: Roster, now: Roster, userIds: string[]): boolean {
    return userIds.some((userId) => {
        const [had, has] = [was, now].map(({ ctx, participants }) =>
            modeGuise(ctx.map, participants, userId)
        );

        return now.participants.some((p) => {
            const [old, young] = [had, has].map((g) =>
                g?.ids.has(p.basicInfo.id) ? g.participant(p) : null
            );

            return !old !== !young || !jsonEqual(old?.basicInfo, young?.basicInfo);
        });
    });
}

/** Whether the frame speaks of somebody by id, name or part of a name */
function speaksOf(
    frame: ClientBattleDelta,
    ids: ReadonlySet<string>,
    participants: BattleParticipant[]
): boolean {
    const text = JSON.stringify(frame);

    const names = renamesOf(participants, (id) =>
        ids.has(id) ? { name: '' } : undefined
    );

    return (
        [...ids].some((id) => text.includes(`"${id}"`)) ||
        [...names]
            .filter(([from, to]) => from !== to)
            .some(([from]) => text.includes(from))
    );
}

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

/**
 * The frame of all players when some of them know what the others do not, or take an ally for an enemy.
 * Whatever touches somebody in disguise becomes a plain refetch, so no frame tells that there is a disguise.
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

    if (
        guised.size &&
        (guiseMoved(raw[0], raw[1], players) ||
            speaksOf(frame, guised, order))
    )
        return 'refetch';

    const owners = new Set(raw.flatMap(zoneOwners));

    if (!owners.size) return frame;

    const sights = sightsOf(fog, mirrored);

    const [was, now] = raw.map(({ ctx, participants }, i) => ({
        ctx,
        participants: participants.map(mirror),
        sight: i ? sights.now : sights.was,
    }));

    const personal = players.filter(
        (userId) => owners.has(userId) && !mapTold(frame, was, now, userId)
    );

    return personal.length ? { ...frame, personal } : frame;
}

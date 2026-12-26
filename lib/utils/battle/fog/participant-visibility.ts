import { FOG_DEFAULT_VISION_RADIUS } from './constants';
import { fogViewOfAny } from './fog-view';
import { liveSensorsOf } from './sensors';

import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import type { DmIds } from '@/lib/utils/battle/participant/control/control-ownership';
import { isOffMap } from '@/lib/utils/battle/participant/presence/off-map';
import {
    type Eyes,
    lookersOf,
    playerIdsOf,
    sidesOf,
} from '@/lib/utils/battle/vision/lookers';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapState,
    FogMode,
    FogState,
} from '@/types/battle/grid';

export interface FogContext {
    map: BattleMapConfig | null | undefined;
    fog?: FogState;
    doors?: BattleMapState['doors'];
    removedEdges?: BattleMapState['removedEdges'];
    dmUserIds: DmIds;
    cellFeet: number;
}

interface FogOptions {
    isDM: boolean;
    tileBlocksSight?: ReadonlySet<string>;
}

export type FogViewOptions = FogOptions & {
    viewerId: string | null;
    shareAllies?: boolean;
};

export const fogModeOf = ({ map, fog }: Pick<FogContext, 'map' | 'fog'>) =>
    hasMapMode(map) ? 'off' : (fog?.mode ?? 'off');

/** Under a fog the DM opens by hand the server composes the map of a player and leaves out what is hidden: no edges of the library, no cells of the tiles are added to it */
export const isMapComposed = ({
    isDM,
    map,
    mapState,
}: Pick<BattleScene, 'isDM' | 'map' | 'mapState'>): boolean =>
    !isDM && fogModeOf({ map, fog: mapState?.fog }) === 'reveal';

/** The single fog visibility computation shared by the battle map hook and the server redaction. */
const viewOfAny = (
    ctx: FogContext & { map: BattleMapConfig },
    participants: readonly BattleParticipant[],
    options: FogOptions & Eyes
) =>
    fogViewOfAny({
        map: ctx.map,
        participants,
        mode: fogModeOf(ctx),
        revealed: ctx.fog?.revealed ?? [],
        radius: ctx.fog?.visionRadius ?? FOG_DEFAULT_VISION_RADIUS,
        sensors: liveSensorsOf(ctx.map, participants),
        dmUserIds: ctx.dmUserIds,
        cellFeet: ctx.cellFeet,
        ...options,
    });

export const fogViewOf = (
    ctx: FogContext & { map: BattleMapConfig },
    participants: readonly BattleParticipant[],
    { viewerId, shareAllies = false, ...options }: FogViewOptions
) =>
    viewOfAny(ctx, participants, {
        ...options,
        ...lookersOf(participants, {
            userIds: [viewerId],
            shareAllies,
            dmUserIds: ctx.dmUserIds,
        }),
    });

export interface FogSight {
    /** Placed participants that no viewer can currently see */
    hiddenIds: Set<string>;
    /** Cells at least one viewer sees; null when there is no fog */
    visible: ReadonlySet<string> | null;
    mode: FogMode;
}

function fogSight(
    ctx: FogContext,
    participants: readonly BattleParticipant[],
    { userIds, sides }: Eyes
): FogSight {
    const { map } = ctx;

    const mode = fogModeOf(ctx);

    const isOwn = (p: BattleParticipant) =>
        userIds.includes(p.basicInfo.controlledBy);

    const offMapIds = participants
        .filter((p) => p.battleData.position && isOffMap(p) && !isOwn(p))
        .map((p) => p.basicInfo.id);

    if (!map || mode === 'off')
        return { hiddenIds: new Set(offMapIds), visible: null, mode: 'off' };

    const { visible, visibleIds: seen } = viewOfAny(
        { ...ctx, map },
        participants,
        {
            userIds,
            sides,
            isDM: false,
        }
    );

    const known = new Set([...sides, ...sidesOf(participants, userIds)]);

    // fogView never lists fallen tokens, but a downed hero stays known to its side
    const knownToViewers = (p: BattleParticipant) =>
        isFallen(p) && (isOwn(p) || known.has(p.basicInfo.side));

    const hiddenIds = new Set([
        ...offMapIds,
        ...participants
            .filter(
                (p) =>
                    p.battleData.position &&
                    !seen.has(p.basicInfo.id) &&
                    !knownToViewers(p)
            )
            .map((p) => p.basicInfo.id),
    ]);

    return { hiddenIds, visible, mode };
}

/** Placed participants that none of `userIds` can currently see; empty when fog is off. */
export const fogHiddenIds = (
    ctx: FogContext,
    participants: readonly BattleParticipant[],
    userIds: Eyes['userIds'],
    { shareAllies = false }: { shareAllies?: boolean } = {}
): Set<string> =>
    fogSight(ctx, participants, {
        userIds,
        sides: shareAllies ? sidesOf(participants, userIds) : new Set(),
    }).hiddenIds;

/** Players are allies: one visibility union over the whole party. The fog alone; what is sent is decided by `partySightOf`. */
export const fogSightOfPlayers = (
    ctx: FogContext,
    participants: readonly BattleParticipant[]
): FogSight =>
    fogSight(
        ctx,
        participants,
        lookersOf(participants, {
            userIds: playerIdsOf(participants, ctx.dmUserIds),
            shareAllies: true,
            dmUserIds: ctx.dmUserIds,
        })
    );

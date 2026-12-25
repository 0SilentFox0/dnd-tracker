import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { applyBattleDelta } from '@/lib/utils/battle/client/apply-delta';
import {
    composeEffectiveMap,
    type LibraryEdges,
} from '@/lib/utils/battle/map-storage/effective-map';
import {
    redactDeltaForPlayers,
    toBattleResponse,
    viewerOf,
} from '@/lib/utils/battle/pipeline/battle-response';
import { buildClientDelta } from '@/lib/utils/battle/pipeline/client-delta';
import { deltaFogOf } from '@/lib/utils/battle/pipeline/delta-fog';
import { buildPusherMessages } from '@/lib/utils/battle/pipeline/pusher-messages';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { readFrame } from '@/lib/utils/battle/view/nameless';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type {
    BattleRefetchSignal,
    BattleScene,
    ClientBattleDelta,
} from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type {
    BattleMapConfig,
    BattleMapState,
    MapBase,
} from '@/types/battle-grid';

export const DM = 'dm-user';

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 1,
    turnIndex: 0,
    version: 3,
    eventSeq: 4,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

export const creature = (
    id: string,
    controlledBy: string,
    x: number,
    basicInfo: Partial<BattleParticipant['basicInfo']> = {}
): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id,
            controlledBy,
            name: id,
            side: ParticipantSide.ALLY,
            ...basicInfo,
        },
        battleData: { ...p.battleData, position: { x, y: 2 }, facing: 'e' },
    };
};

export interface State {
    /** As it is stored, and as a result may carry it: the state and the edges of the library lie over it, a library map has no edges of its own */
    map: BattleMapConfig;
    ps: BattleParticipant[];
    mapState?: BattleMapState;
    library?: LibraryEdges & MapBase;
}

const NO_STATE: BattleMapState = { removedEdges: [], doors: {} };

const metaOf = ({ map, mapState = NO_STATE, library }: State) => ({
    name: 'Battle',
    description: null,
    setup: [],
    friendlyFire: true,
    rules: DEFAULT_RULES,
    critChoiceByDm: false,
    map: composeEffectiveMap(map, mapState, library),
    mapState,
    mapBase: library ?? {
        ...(map.walls && { walls: map.walls }),
        ...(map.bars && { bars: map.bars }),
    },
    ...(library && { mapRef: { mapId: 'm1', version: 1 } }),
    dmUserIds: [DM],
    createdAt: new Date(0),
});

const wire = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export const get = (
    state: State,
    view: { isDM?: boolean; userId?: string },
    version = 3
): BattleScene =>
    wire(
        toBattleResponse(
            { meta: metaOf(state) },
            { ...scene, version },
            state.ps,
            [],
            { mode: 'full', entries: [] },
            view
        )
    );

/** One mutation as the server sends it: to the channel, to the DM and in the answer of each player */
export function mutate(
    before: State,
    after: State,
    log: BattleAction[] = [],
    fullIds: string[] = []
) {
    const next = { ...scene, version: 4 };

    const meta = metaOf(before);

    const patch = {
        map: after.map === before.map ? undefined : after.map,
        mapState: after.mapState,
    };

    const delta = buildClientDelta({
        before: {
            scene,
            meta,
            participants: before.ps,
            pending: [],
        },
        after: next,
        participants: after.ps,
        pending: [],
        stored: after.ps.filter((p) => !before.ps.includes(p)),
        fullIds,
        log,
        ...patch,
    });

    const fog = deltaFogOf({ meta, participants: before.ps }, patch);

    const [frame, dm] = buildPusherMessages({
        before: scene,
        after: next,
        participants: after.ps,
        rules: DEFAULT_RULES,
        delta,
        fog,
    }).map((m) => wire(m.payload) as ClientBattleDelta | BattleRefetchSignal);

    const answer = (userId: string): ClientBattleDelta =>
        wire(
            redactDeltaForPlayers(
                delta,
                after.ps,
                DEFAULT_RULES,
                viewerOf({ userId }, after.ps),
                fog
            ).delta
        );

    const merged = (
        view: { isDM?: boolean; userId?: string },
        sent: ClientBattleDelta | BattleRefetchSignal
    ) => {
        if ('refetch' in sent) return 'refetch';

        const cached = get(before, view);

        return applyBattleDelta(
            cached,
            view.userId ? readFrame(sent, cached, view.userId) : sent
        );
    };

    return {
        delta: wire(delta),
        frame,
        dm: dm ?? frame,
        answer,
        merged,
        fresh: (view: { isDM?: boolean; userId?: string }) =>
            get(after, view, 4),
    };
}

export const personalOf = (frame: ClientBattleDelta | BattleRefetchSignal) =>
    ('personal' in frame && frame.personal) || [];

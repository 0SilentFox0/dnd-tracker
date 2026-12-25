import { expect } from 'vitest';

import { DM_IDS, wire } from './unseen-world';

import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { BattleStatus } from '@/lib/constants/battle';
import { prepareSave } from '@/lib/server/battles/store/prepare-save';
import { applyBattleDelta } from '@/lib/utils/battle/client/apply-delta';
import { FOG_DEFAULT_VISION_RADIUS } from '@/lib/utils/battle/fog/constants';
import {
    composeEffectiveMap,
    type LibraryEdges,
} from '@/lib/utils/battle/map-storage/effective-map';
import { persistedMap } from '@/lib/utils/battle/map-storage/persisted-map';
import { toBattleResponse } from '@/lib/utils/battle/pipeline/battle-response';
import {
    type BattleMutationContext,
    type MutationResult,
    runGuardedBattleOperationCore,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { readFrame } from '@/lib/utils/battle/view/nameless';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type {
    BattleRefetchSignal,
    BattleScene,
    ClientBattleDelta,
} from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, BattleMapState } from '@/types/battle-grid';

/** The layers as the rows keep them */
export interface Stored {
    map: BattleMapConfig | null;
    state: BattleMapState | null;
    ps: BattleParticipant[];
    /** The versions of the library map, from 1 on; without them the map is the battle's own */
    library?: LibraryEdges[];
}

export type Mutate = (
    ctx: BattleMutationContext
) => MutationResult | Promise<MutationResult>;

type View = { isDM: boolean; userId: string };

type Meta = LoadedBattle['meta'];

/** The map layers as `loadBattle` lays them */
function layersOf(
    map: BattleMapConfig | null,
    mapState: BattleMapState | null,
    mapRef: Meta['mapRef'],
    library?: LibraryEdges[]
): Pick<Meta, 'map' | 'mapState' | 'mapRef' | 'mapBase'> {
    const edges = mapRef ? library?.[mapRef.version - 1] : undefined;

    return {
        map: map && composeEffectiveMap(map, mapState, edges),
        mapState,
        mapRef,
        mapBase: edges
            ? { walls: [...edges.walls], bars: [...edges.bars] }
            : {
                  ...(map?.walls && { walls: map.walls }),
                  ...(map?.bars && { bars: map.bars }),
              },
    };
}

export const loadedOf = (
    { map, state, ps, library }: Stored,
    isDM: boolean
): LoadedBattle => ({
    scene: {
        id: 'b1',
        campaignId: 'c1',
        status: BattleStatus.ACTIVE,
        round: 1,
        turnIndex: 0,
        version: 1,
        eventSeq: 4,
        pendingChoice: null,
        startedAt: new Date(0),
        completedAt: null,
    },
    meta: {
        name: 'B',
        description: null,
        setup: [],
        friendlyFire: false,
        rules: DEFAULT_RULES,
        critChoiceByDm: false,
        createdAt: new Date(0),
        dmUserIds: DM_IDS,
        ...layersOf(
            map,
            state,
            library ? { mapId: 'm1', version: 1 } : null,
            library
        ),
    },
    participants: ps,
    pending: [],
    isDM,
});

/** What the next request loads after `saveBattle` wrote the result */
function reloaded(
    before: LoadedBattle,
    result: MutationResult,
    stored: Stored
): LoadedBattle {
    const { scene = {}, participants, pending } = result;

    const { meta } = before;

    const state =
        scene.mapState === undefined ? stored.state : scene.mapState;

    const map =
        scene.map === undefined
            ? stored.map
            : scene.map && persistedMap(meta, scene.map, state);

    return {
        ...before,
        scene: { ...applyScenePatch(before.scene, scene), version: 2 },
        meta: {
            ...meta,
            ...layersOf(
                wire(map),
                wire(state),
                scene.mapRef ?? meta.mapRef,
                stored.library
            ),
        },
        participants,
        pending,
    };
}

const get = (
    { scene, meta, participants, pending }: LoadedBattle,
    view: View
): BattleScene =>
    wire(
        toBattleResponse(
            { meta },
            scene,
            participants,
            pending,
            { mode: 'full', entries: [] },
            view
        )
    );

const NO_STATE: BattleMapState = { removedEdges: [], doors: {} };

const NO_FOG = {
    mode: 'off',
    revealed: [],
    visionRadius: FOG_DEFAULT_VISION_RADIUS,
};

/** What the map of the scene shows, an empty layer being the same as none */
function shownOf(scene: BattleScene) {
    const { mapState = NO_STATE, initiativeOrder, status } = scene;

    const plain = {
        status,
        mapRef: scene.mapRef,
        map: scene.map,
        mapState: { ...mapState, fog: mapState.fog ?? NO_FOG },
        initiativeOrder,
    };

    return JSON.parse(JSON.stringify(plain), (_key, v: unknown) =>
        Array.isArray(v) && v.every((x) => typeof x === 'string')
            ? [...v].sort()
            : v
    ) as typeof plain;
}

type Sent = ClientBattleDelta | BattleRefetchSignal;

export interface Step {
    /** The channel of the players */
    frame: Sent;
    /** What the DM gets: the channel of the DM, or the shared one when there is nothing to hide */
    dm: Sent;
    /** `isReadAgain`: the players are told to ask for the scene, the DM never is */
    expectInStep: (isReadAgain?: boolean) => void;
}

/** One request through the real pipeline, and what everybody has after it beside a fresh `GET` */
export async function step(
    stored: Stored,
    mutate: Mutate,
    userId: string = DM_IDS[0]
): Promise<Step> {
    const isDM = userId === DM_IDS[0];

    const loaded = loadedOf(stored, isDM);

    const store = memoryPipeline(loaded);

    let saved: MutationResult | undefined;

    const outcome = await runGuardedBattleOperationCore(
        userId,
        {},
        undefined,
        { params: { id: 'c1', battleId: 'b1' }, access: 'member', mutate },
        {
            ...store.deps,
            saveBattle: async (before, result) => {
                saved = result as MutationResult;

                return prepareSave(before, result).delta;
            },
        }
    );

    const { delta: reply } = outcome;

    if (!saved || !reply) throw new Error('nothing was saved');

    const after = reloaded(loaded, saved, stored);

    const [frame, dm = frame] = store.published
        .filter((m) => m.event === 'battle-delta')
        .map((m) => wire(m.payload) as Sent);

    const expectView = (view: View, sent: Sent) => {
        const cached = get(loaded, view);

        const merged =
            'refetch' in sent
                ? 'refetch'
                : applyBattleDelta(
                      cached,
                      view.isDM ? sent : readFrame(sent, cached, view.userId)
                  );

        expect(merged === 'refetch' ? merged : shownOf(merged)).toEqual(
            shownOf(get(after, view))
        );
    };

    return {
        frame,
        dm,
        expectInStep: (isReadAgain = false) => {
            if (isReadAgain) expect(frame).toMatchObject({ refetch: true });
            else
                for (const player of ['u1', 'u2'])
                    expectView({ isDM: false, userId: player }, frame);

            expectView({ isDM: true, userId: DM_IDS[0] }, dm);
            expectView({ isDM, userId }, wire(reply));
        },
    };
}

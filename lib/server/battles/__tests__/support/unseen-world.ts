import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { prepareSave } from '@/lib/server/battles/store/prepare-save';
import { makeEffect, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { applyBattleDelta } from '@/lib/utils/battle/client/apply-delta';
import { toBattleResponse } from '@/lib/utils/battle/pipeline/battle-response';
import {
    type MutationResult,
    runGuardedBattleOperationCore,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, FogState, GridPoint } from '@/types/battle-grid';

export const by = (
    p: BattleParticipant,
    controlledBy: string
): BattleParticipant => ({
    ...p,
    basicInfo: { ...p.basicInfo, controlledBy },
    battleData: { ...p.battleData, facing: 'e' },
});

export const ally = (id: string, at: GridPoint, controlledBy: string) =>
    by(placed(id, { side: ParticipantSide.ALLY, at }), controlledBy);

export const foeAt = (at: GridPoint, id = 'foe') =>
    by(placed(id, { at }), CONTROLLED_BY_DM);

export const data = (
    p: BattleParticipant,
    over: Partial<BattleParticipant['battleData']>
): BattleParticipant => ({ ...p, battleData: { ...p.battleData, ...over } });

export const unseen = (p: BattleParticipant) =>
    data(p, {
        activeEffects: [
            makeEffect('veil', { effects: [{ type: 'invisible', value: 0 }] }),
        ],
    });

export const torch = (p: BattleParticipant, bright: number) =>
    data(p, {
        resolvedAbilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [{ kind: 'emitLight', bright, dim: bright } as never],
            }),
        ],
    });

export interface State {
    map: BattleMapConfig | null;
    ps: BattleParticipant[];
    fog?: FogState;
}

/** The campaign's owner and a member made a DM: an NPC hero is stored with the id of the one who made it */
export const DM_IDS = ['dm-user', 'co-dm'];

export const loadedOf = (
    { map, ps, fog }: State,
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
        map,
        mapRef: null,
        mapState: fog ? { removedEdges: [], doors: {}, fog } : null,
        dmUserIds: DM_IDS,
    },
    participants: ps,
    pending: [],
    isDM,
});

/** The scene as `GET` answers it */
export const get = (
    state: State,
    view: { isDM?: boolean; userId?: string } = { userId: 'u1' },
    version = 1
) => {
    const loaded = loadedOf(state, !!view.isDM);

    return toBattleResponse(
        loaded,
        { ...loaded.scene, version },
        state.ps,
        [],
        { mode: 'full', entries: [] },
        view
    );
};

export const wire = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export const placeOf = (list: BattleParticipant[], id = 'foe') => {
    const { position, facing, turnStartPosition, airborne } = list.find(
        (p) => p.basicInfo.id === id
    )!.battleData;

    return { position, facing, turnStartPosition, landAt: airborne?.landAt };
};

export const NOWHERE = {
    position: undefined,
    facing: undefined,
    turnStartPosition: undefined,
    landAt: undefined,
};

/** One saved change: what the players' channel, the DM's channel and the answer carry */
export async function change(
    before: State,
    after: Partial<State>,
    {
        isDM = true,
        userId = 'u1',
        over = {},
        mutate,
    }: {
        isDM?: boolean;
        userId?: string;
        over?: Partial<MutationResult>;
        mutate?: Parameters<typeof runGuardedBattleOperationCore>[3]['mutate'];
    } = {}
) {
    const store = memoryPipeline(loadedOf(before, isDM));

    const outcome = await runGuardedBattleOperationCore(
        isDM ? DM_IDS[0] : userId,
        {},
        undefined,
        {
            params: { id: 'c1', battleId: 'b1' },
            access: 'member',
            mutate:
                mutate ??
                (() => ({
                    participants: after.ps ?? before.ps,
                    pending: [],
                    events: [],
                    ...(after.map !== undefined && {
                        scene: { map: after.map },
                    }),
                    ...over,
                })),
        },
        {
            ...store.deps,
            saveBattle: async (loaded, result) =>
                prepareSave(loaded, result).delta,
        }
    );

    const deltas = store.published.map((m) => m.payload as ClientBattleDelta);

    const cached = applyBattleDelta(wire(get(before)), wire(deltas[0]));

    return {
        public: deltas[0],
        dm: deltas[1],
        reply: outcome.delta,
        cached,
        events: store.published.map((m) => `${m.channel} ${m.event}`),
    };
}

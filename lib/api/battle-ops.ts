import { campaignPatch, campaignPost, campaignPut } from './client';
import { systemPath } from './system';

import type { AbilityKey } from '@/lib/constants/abilities';
import type {
    CheckRollInput,
    CounterWindowBody,
} from '@/lib/schemas/battle/battles';
import type {
    PlanResolveBody,
    PlanUpdateBody,
} from '@/lib/schemas/battle/plan';
import type {
    CustomConditionKey,
    StandardConditionKey,
} from '@/lib/utils/abilities/schema/kinds';
import type {
    AbilityActionData,
    AttackData,
    AuraZoneData,
    BattleMutationResponse,
    BonusActionData,
    MapBackgroundData,
    MapDoorToggleData,
    MapEdgeRemoveData,
    MapFogData,
    MapLightData,
    MapLookData,
    MapMotionData,
    MapMoveColorData,
    MapTerrainData,
    MapTerrainResponse,
    MapUpdateData,
    MapWallsData,
    MapWeatherData,
    MazeActionData,
    MazeMarkData,
    MoveParticipantData,
    PatchParticipantData,
    SensorMoveData,
    SpellCastData,
    ZoneMoveData,
} from '@/types/api';
import type { BattleAction } from '@/types/battle/actions';
import type { AddParticipantData } from '@/types/battle/setup';

export type WithVersion<T> = T & { expectedVersion?: number };

export type BattleConditionsBody =
    | {
          action: 'apply';
          participantId: string;
          condition: StandardConditionKey | CustomConditionKey;
          rounds?: number;
          levels?: number;
          saveEnds?: { ability: AbilityKey; dc: number };
      }
    | {
          action: 'remove';
          participantId: string;
          condition: StandardConditionKey | CustomConditionKey;
      };

export type SystemConditionBody =
    | {
          action: 'apply';
          participantId: string;
          condition: string;
          levels?: number;
          rounds?: number;
      }
    | {
          action: 'remove';
          participantId: string;
          condition: string;
          all?: boolean;
      };

export interface SystemOpBody {
    action: string;
    body: object;
}

export type InitiativeRollBody = Record<string, never>;

export type InitiativeReorderBody = { order: string[] };

export type CoreActionBody =
    | {
          action:
              | 'dash'
              | 'disengage'
              | 'dodge'
              | 'hide'
              | 'ready'
              | 'standUp'
              | 'escape'
              | 'saveAgain'
              | 'study';
          participantId: string;
      }
    | {
          action: 'help' | 'grapple' | 'freeAlly' | 'readiedAttack';
          participantId: string;
          targetId: string;
      }
    | {
          action: 'breakFree' | 'stanch';
          participantId: string;
          targetId?: string;
      }
    | {
          action: 'shove';
          participantId: string;
          targetId: string;
          mode: 'prone' | 'push';
      };

export type UnitControlData =
    | { mode: 'assign'; participantId: string; controlledBy: string }
    | { mode: 'random' };

export interface AttackResponse {
    hpChanges: BattleAction['hpChanges'];
    // action paused: the DM picks the crit effect, the result arrives later
    pendingChoice?: true;
}

export interface BattleOp<
    TBody extends object,
    TRes = Record<string, unknown>,
> {
    path: string | ((body: TBody) => string);
    method?: 'PATCH' | 'PUT';
    payload?: (body: WithVersion<TBody>) => object;
    invalidate?: ('battles' | 'active-battles')[];
    retryOnConflict?: true;
    mapResponse?: (res: BattleMutationResponse) => BattleMutationResponse<TRes>;
    // type inference for TBody only; unused at runtime
    readonly _body?: TBody;
}

export type BattleOpBody<O> = O extends BattleOp<infer B, infer _R> ? B : never;

export type BattleOpResponse<O> =
    O extends BattleOp<infer _B, infer R> ? R : never;

const op = <TBody extends object, TRes = Record<string, unknown>>(
    def: BattleOp<TBody, TRes>
) => def;

const withHpChanges = (
    res: BattleMutationResponse
): BattleMutationResponse<AttackResponse> => ({
    ...res,
    response: {
        hpChanges: res.delta.log.flatMap((a) => a.hpChanges ?? []),
        ...(res.response?.pendingChoice === true && {
            pendingChoice: true as const,
        }),
    },
});

const BATTLES: ('battles' | 'active-battles')[] = ['battles'];

const BATTLES_AND_ACTIVE: ('battles' | 'active-battles')[] = [
    'battles',
    'active-battles',
];

export const battleOps = {
    nextTurn: op<object>({ path: '/next-turn', invalidate: BATTLES }),
    attack: op<AttackData, AttackResponse>({
        path: '/attack',
        invalidate: BATTLES,
        mapResponse: withHpChanges,
    }),
    system: op<SystemOpBody>({
        path: ({ action }) => systemPath.battle(action),
        payload: ({ body, expectedVersion }) => ({ ...body, expectedVersion }),
    }),
    abilityAction: op<AbilityActionData>({ path: '/ability-action' }),
    auraZone: op<AuraZoneData>({ path: '/aura-zone' }),
    zoneMove: op<ZoneMoveData>({ path: '/zone-move' }),
    sensorMove: op<SensorMoveData>({ path: '/sensor-move' }),
    move: op<MoveParticipantData>({ path: '/move' }),
    mapTerrain: op<MapTerrainData, MapTerrainResponse>({
        path: '/map-terrain',
        retryOnConflict: true,
    }),
    mapWalls: op<MapWallsData>({ path: '/map-walls', retryOnConflict: true }),
    mapEdgeRemove: op<MapEdgeRemoveData>({
        path: '/map-edge-remove',
        retryOnConflict: true,
    }),
    mapFog: op<MapFogData>({ path: '/map-fog', retryOnConflict: true }),
    mapDoorToggle: op<MapDoorToggleData>({ path: '/map-door-toggle' }),
    mapUpdate: op<MapUpdateData>({ path: '/map-update' }),
    maze: op<MazeActionData>({ path: '/maze' }),
    mazeMark: op<MazeMarkData>({ path: '/maze-mark' }),
    mapMotion: op<MapMotionData>({
        path: '/map-motion',
        retryOnConflict: true,
    }),
    mapMoveColor: op<MapMoveColorData>({
        path: '/map-move-color',
        retryOnConflict: true,
    }),
    mapBackground: op<MapBackgroundData>({ path: '/map-background' }),
    mapLight: op<MapLightData>({
        path: '/map-light',
        retryOnConflict: true,
    }),
    mapLook: op<MapLookData>({ path: '/map-look', retryOnConflict: true }),
    mapWeather: op<MapWeatherData>({
        path: '/map-weather',
        retryOnConflict: true,
    }),
    bonusAction: op<BonusActionData>({ path: '/bonus-action' }),
    castSpell: op<SpellCastData, AttackResponse>({
        path: '/spell',
        mapResponse: withHpChanges,
    }),
    checkRoll: op<CheckRollInput>({
        path: '/check-roll',
        retryOnConflict: true,
    }),
    counterWindow: op<CounterWindowBody, { countered?: boolean }>({
        path: '/counter-window',
    }),
    start: op<object>({ path: '/start', invalidate: BATTLES_AND_ACTIVE }),
    reset: op<object>({ path: '/reset', invalidate: BATTLES }),
    complete: op<{ result?: 'victory' | 'defeat' }>({
        path: '/complete',
        invalidate: BATTLES_AND_ACTIVE,
    }),
    rollback: op<{ actionIndex: number }>({
        path: '/rollback',
        invalidate: BATTLES,
    }),
    addParticipant: op<AddParticipantData>({ path: '/add-participant' }),
    reveal: op<{ participantIds: string[] }>({ path: '/reveal-participant' }),
    planUpdate: op<PlanUpdateBody>({ path: '/plan', method: 'PUT' }),
    planResolve: op<PlanResolveBody>({ path: '/plan-resolve' }),
    conditions: op<BattleConditionsBody>({ path: '/conditions' }),
    systemCondition: op<SystemConditionBody>({
        path: systemPath.battle('system-condition'),
    }),
    initiativeReorder: op<InitiativeReorderBody>({
        path: '/initiative-reorder',
    }),
    initiativeRoll: op<InitiativeRollBody>({ path: '/initiative-roll' }),
    coreAction: op<CoreActionBody>({ path: systemPath.battle('core-action') }),
    scaleUnits: op<{ direction: 'buff' | 'debuff' }>({ path: '/scale-units' }),
    unitControl: op<UnitControlData>({ path: '/unit-control' }),
    refreshSources: op<Record<string, never>>({ path: '/refresh-sources' }),
    swapGear: op<{ participantId: string }>({ path: '/swap-gear' }),
    updateParticipant: op<{
        participantId: string;
        data: PatchParticipantData;
    }>({
        path: (body) => `/participants/${body.participantId}`,
        method: 'PATCH',
        payload: ({ data, expectedVersion }) => ({ ...data, expectedVersion }),
    }),
} as const;

export const battleOpPath = <T extends object, R>(
    operation: BattleOp<T, R>,
    battleId: string,
    body: T
) =>
    `/battles/${battleId}${typeof operation.path === 'function' ? operation.path(body) : operation.path}`;

export async function callBattleOp<TBody extends object, TRes>(
    operation: BattleOp<TBody, TRes>,
    campaignId: string,
    battleId: string,
    data: WithVersion<TBody>
): Promise<BattleMutationResponse<TRes>> {
    const path = battleOpPath(operation, battleId, data);

    const body = operation.payload ? operation.payload(data) : data;

    const send =
        operation.method === 'PATCH'
            ? campaignPatch
            : operation.method === 'PUT'
              ? campaignPut
              : campaignPost;

    const res = await send<BattleMutationResponse<TRes>>(
        campaignId,
        path,
        body
    );

    return operation.mapResponse
        ? operation.mapResponse(res as BattleMutationResponse)
        : res;
}

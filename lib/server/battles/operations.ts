import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import {
    planResolveBodySchema,
    planUpdateBodySchema,
} from '@/lib/schemas/battle-plan';
import { sensorMoveSchema } from '@/lib/schemas/battle-sensors';
import {
    abilityActionSchema,
    attackBodySchema,
    auraZoneSchema,
    bonusActionSchema,
    castSpellSchema,
    counterWindowSchema,
    mapBackgroundBodySchema,
    mapDoorToggleSchema,
    mapEdgeRemoveSchema,
    mapFogSchema,
    mapLightSchema,
    mapMotionSchema,
    mapTerrainSchema,
    mapUpdateSchema,
    mapWallsSchema,
    mapWeatherSchema,
    mazeActionSchema,
    mazeMarkSchema,
    moveSchema,
    nextTurnSchema,
    patchParticipantSchema,
    zoneMoveSchema,
} from '@/lib/schemas/battles';
import { ContentError } from '@/lib/server/content/errors';
import {
    systemBattleOperation,
    systemBattleOperationOf,
} from '@/lib/server/systems/lookup';
import type { BattleOperationDeps } from '@/lib/server/systems/types';
import {
    BattleAccess,
    type BattleMutationContext,
    type RunBattleMutationOptions,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';

export type BattleOperationParams = {
    id: string;
    battleId: string;
    participantId?: string;
};
type Definition = Omit<RunBattleMutationOptions<unknown>, 'params'>;
type Loader = (params: BattleOperationParams) => Promise<Definition>;
type Loaded<T> = Pick<RunBattleMutationOptions<T>, 'schema' | 'mutate'>;
type Settings<T> = Omit<
    RunBattleMutationOptions<T>,
    'params' | 'schema' | 'mutate'
>;

function operation<T>({
    load,
    ...settings
}: Settings<T> & {
    load: (params: BattleOperationParams) => Promise<Loaded<T>>;
}): Loader {
    return async (params) =>
        ({
            requireStatus: BattleStatus.ACTIVE,
            ...settings,
            ...(await load(params)),
        }) as Definition;
}

export const mutateSystemOperation =
    (name: string, missing: string) =>
    async (ctx: BattleMutationContext, body: unknown) =>
        (await loadSystemOperation(name, missing)).mutate(ctx, body);

async function loadSystemOperation(
    name: string,
    missing: string
): Promise<Loaded<unknown>> {
    const known = systemBattleOperation(name);

    if (!known)
        throw new BattleAccessError(404, API_ERRORS.BATTLE_UNKNOWN_OPERATION);

    const deps: BattleOperationDeps = {
        attack: async (ctx, request, resume, replay) => {
            const { createAttackMutation } = await import(
                '@/lib/server/battles/mutations/attack/attack-mutation'
            );

            return createAttackMutation(undefined, replay)(
                ctx,
                request,
                resume
            );
        },
        spell: async (ctx, request, resume) => {
            const { createSpellMutation } = await import(
                '@/lib/server/battles/mutations/spell/spell-mutation'
            );

            return createSpellMutation()(ctx, request, resume);
        },
        legendary: async (ctx, request) => {
            const { legendaryMutation } = await import(
                '@/lib/server/battles/mutations/core-action/legendary-mutation'
            );

            return legendaryMutation(ctx, request);
        },
    };

    const { schema } = await known.load(deps);

    const mutate = async (ctx: BattleMutationContext, body: unknown) => {
        const op = systemBattleOperationOf(ctx.meta.rules, name);

        if (!op) throw new BattleRuleError('action_rejected', missing);

        const loaded = await op.load(deps);

        return loaded.mutate(ctx, loaded.schema.parse(body) as never);
    };

    return { schema, mutate };
}

const { DM, MEMBER, CURRENT_CONTROLLER } = BattleAccess;

const abilityOperation = <T,>(load: () => Promise<Loaded<T>>) =>
    operation({
        access: MEMBER,
        blockedByMode: true,
        rateLimitScope: 'abilityAction',
        respond: 'wrapped',
        load,
    });

const OPERATIONS: Record<string, Loader> = {
    'ability-action': abilityOperation(async () => {
        const { abilityActionMutation } = await import(
            '@/lib/server/battles/mutations/ability-action/ability-action-mutation'
        );

        return {
            schema: abilityActionSchema,
            mutate: abilityActionMutation,
        };
    }),
    'counter-window': operation({
        access: MEMBER,
        allowWhileCritPending: true,
        rateLimitScope: 'spell',
        load: async () => {
            const { createCounterWindowMutation } = await import(
                '@/lib/server/battles/mutations/counter-window/counter-window-mutation'
            );

            return {
                schema: counterWindowSchema,
                mutate: createCounterWindowMutation(),
            };
        },
    }),
    'add-participant': operation({
        access: DM,
        allowWhileAwaitingDm: true,
        load: async () => {
            const { addParticipantSchema, createAddParticipantMutation } =
                await import(
                    '@/lib/server/battles/mutations/add-participant/add-participant-mutation'
                );

            return {
                schema: addParticipantSchema,
                mutate: createAddParticipantMutation(),
            };
        },
    }),
    attack: operation({
        access: MEMBER,
        blockedByMode: true,
        rateLimitScope: 'attack',
        load: async () => {
            const { attackMutation } = await import(
                '@/lib/server/battles/mutations/attack/attack-mutation'
            );

            return { schema: attackBodySchema, mutate: attackMutation };
        },
    }),
    'aura-zone': abilityOperation(async () => {
        const { auraZoneMutation } = await import(
            '@/lib/server/battles/mutations/aura-zone/aura-zone-mutation'
        );

        return { schema: auraZoneSchema, mutate: auraZoneMutation };
    }),
    'zone-move': abilityOperation(async () => {
        const { zoneMoveMutation } = await import(
            '@/lib/server/battles/mutations/zone-move/zone-move-mutation'
        );

        return { schema: zoneMoveSchema, mutate: zoneMoveMutation };
    }),
    'sensor-move': abilityOperation(async () => {
        const { sensorMoveMutation } = await import(
            '@/lib/server/battles/mutations/sensor-move/sensor-move-mutation'
        );

        return { schema: sensorMoveSchema, mutate: sensorMoveMutation };
    }),
    'bonus-action': operation({
        access: MEMBER,
        blockedByMode: true,
        rateLimitScope: 'bonusAction',
        respond: 'wrapped',
        load: async () => {
            const { bonusActionMutation } = await import(
                '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation'
            );

            return { schema: bonusActionSchema, mutate: bonusActionMutation };
        },
    }),
    complete: operation({
        access: DM,
        allowWhileAwaitingDm: true,
        allowWhileCritPending: true,
        load: async () => {
            const { completeBattleSchema, completeMutation } = await import(
                '@/lib/server/battles/mutations/complete/complete-mutation'
            );

            return { schema: completeBattleSchema, mutate: completeMutation };
        },
    }),
    conditions: operation({
        access: DM,
        load: async () => {
            const { battleConditionsMutation, battleConditionsSchema } =
                await import(
                    '@/lib/server/battles/mutations/conditions/conditions-mutation'
                );

            return {
                schema: battleConditionsSchema,
                mutate: battleConditionsMutation,
            };
        },
    }),
    'initiative-reorder': operation({
        access: DM,
        load: async () => {
            const { initiativeReorderMutation, initiativeReorderSchema } =
                await import(
                    '@/lib/server/battles/mutations/initiative/initiative-reorder-mutation'
                );

            return {
                schema: initiativeReorderSchema,
                mutate: initiativeReorderMutation,
            };
        },
    }),
    'initiative-roll': operation({
        access: DM,
        load: async () => {
            const { initiativeRollMutation, initiativeRollSchema } =
                await import(
                    '@/lib/server/battles/mutations/initiative/initiative-roll-mutation'
                );

            return {
                schema: initiativeRollSchema,
                mutate: initiativeRollMutation,
            };
        },
    }),
    'map-terrain': operation({
        access: DM,
        rateLimitScope: 'mapTerrain',
        load: async () => {
            const { mapTerrainMutation } = await import(
                '@/lib/server/battles/mutations/map-terrain/map-terrain-mutation'
            );

            return { schema: mapTerrainSchema, mutate: mapTerrainMutation };
        },
    }),
    'map-walls': operation({
        access: DM,
        blockedByMode: true,
        rateLimitScope: 'mapWalls',
        load: async () => {
            const { mapWallsMutation } = await import(
                '@/lib/server/battles/mutations/map-walls/map-walls-mutation'
            );

            return { schema: mapWallsSchema, mutate: mapWallsMutation };
        },
    }),
    'map-edge-remove': operation({
        access: DM,
        blockedByMode: true,
        rateLimitScope: 'mapEdgeRemove',
        load: async () => {
            const { mapEdgeRemoveMutation } = await import(
                '@/lib/server/battles/mutations/map-edge-remove/map-edge-remove-mutation'
            );

            return {
                schema: mapEdgeRemoveSchema,
                mutate: mapEdgeRemoveMutation,
            };
        },
    }),
    'map-fog': operation({
        access: DM,
        blockedByMode: true,
        rateLimitScope: 'mapWalls',
        load: async () => {
            const { mapFogMutation } = await import(
                '@/lib/server/battles/mutations/map-fog/map-fog-mutation'
            );

            return { schema: mapFogSchema, mutate: mapFogMutation };
        },
    }),
    'map-door-toggle': operation({
        access: MEMBER,
        blockedByMode: true,
        rateLimitScope: 'mapDoor',
        load: async () => {
            const { mapDoorToggleMutation } = await import(
                '@/lib/server/battles/mutations/map-door-toggle/map-door-toggle-mutation'
            );

            return {
                schema: mapDoorToggleSchema,
                mutate: mapDoorToggleMutation,
            };
        },
    }),
    'map-update': operation({
        access: DM,
        rateLimitScope: 'mapUpdate',
        load: async () => {
            const { mapUpdateMutation } = await import(
                '@/lib/server/battles/mutations/map-update/map-update-mutation'
            );

            return { schema: mapUpdateSchema, mutate: mapUpdateMutation };
        },
    }),
    'map-background': operation({
        access: DM,
        rateLimitScope: 'mapBackground',
        load: async ({ id }) => {
            const { createMapBackgroundMutation } = await import(
                '@/lib/server/battles/mutations/map-background/map-background-mutation'
            );

            return {
                schema: mapBackgroundBodySchema,
                mutate: createMapBackgroundMutation(id),
            };
        },
    }),
    'map-motion': operation({
        access: DM,
        rateLimitScope: 'mapMotion',
        load: async () => {
            const { mapMotionMutation } = await import(
                '@/lib/server/battles/mutations/map-motion/map-motion-mutation'
            );

            return { schema: mapMotionSchema, mutate: mapMotionMutation };
        },
    }),
    'map-light': operation({
        access: DM,
        rateLimitScope: 'mapLight',
        load: async () => {
            const { mapLightMutation } = await import(
                '@/lib/server/battles/mutations/map-light/map-light-mutation'
            );

            return { schema: mapLightSchema, mutate: mapLightMutation };
        },
    }),
    'map-look': operation({
        access: DM,
        rateLimitScope: 'mapLook',
        load: async () => {
            const { mapLookBodySchema } = await import(
                '@/lib/schemas/look-parts'
            );

            const { mapLookMutation } = await import(
                '@/lib/server/battles/mutations/map-look/map-look-mutation'
            );

            return { schema: mapLookBodySchema, mutate: mapLookMutation };
        },
    }),
    'map-weather': operation({
        access: DM,
        rateLimitScope: 'mapWeather',
        load: async () => {
            const { mapWeatherMutation } = await import(
                '@/lib/server/battles/mutations/map-weather/map-weather-mutation'
            );

            return { schema: mapWeatherSchema, mutate: mapWeatherMutation };
        },
    }),
    'plan-update': operation({
        access: DM,
        requireStatus: [BattleStatus.PREPARED, BattleStatus.ACTIVE],
        allowWhileAwaitingDm: true,
        allowWhileCritPending: true,
        rateLimitScope: 'plan',
        load: async ({ id }) => {
            const { createPlanUpdateMutation } = await import(
                '@/lib/server/battles/mutations/plan/plan-update-mutation'
            );

            return {
                schema: planUpdateBodySchema,
                mutate: createPlanUpdateMutation(id),
            };
        },
    }),
    'plan-resolve': operation({
        access: DM,
        requireStatus: BattleStatus.ACTIVE,
        allowWhileAwaitingDm: true,
        rateLimitScope: 'plan',
        load: async () => {
            const { planResolveMutation } = await import(
                '@/lib/server/battles/mutations/plan/plan-resolve-mutation'
            );

            return {
                schema: planResolveBodySchema,
                mutate: planResolveMutation,
            };
        },
    }),
    maze: operation({
        access: DM,
        rateLimitScope: 'maze',
        load: async () => {
            const { mazeMutation } = await import(
                '@/lib/server/battles/mutations/maze/maze-mutation'
            );

            return { schema: mazeActionSchema, mutate: mazeMutation };
        },
    }),
    'maze-mark': operation({
        access: MEMBER,
        blockedByMode: true,
        rateLimitScope: 'mazeMark',
        load: async () => {
            const { mazeMarkMutation } = await import(
                '@/lib/server/battles/mutations/maze-mark/maze-mark-mutation'
            );

            return { schema: mazeMarkSchema, mutate: mazeMarkMutation };
        },
    }),
    move: operation({
        access: MEMBER,
        rateLimitScope: 'move',
        respond: 'wrapped',
        load: async () => {
            const { moveMutation } = await import(
                '@/lib/server/battles/mutations/move/move-mutation'
            );

            return { schema: moveSchema, mutate: moveMutation };
        },
    }),
    'next-turn': operation({
        access: CURRENT_CONTROLLER,
        rateLimitScope: 'nextTurn',
        load: async () => {
            const { nextTurnMutation } = await import(
                '@/lib/server/battles/mutations/next-turn/next-turn-mutation'
            );

            return { schema: nextTurnSchema, mutate: nextTurnMutation };
        },
    }),
    'swap-gear': operation({
        access: MEMBER,
        blockedByMode: true,
        respond: 'wrapped',
        load: async () => {
            const { swapGearMutation, swapGearSchema } = await import(
                '@/lib/server/battles/mutations/swap-gear/swap-gear-mutation'
            );

            return { schema: swapGearSchema, mutate: swapGearMutation };
        },
    }),
    'refresh-sources': operation({
        access: DM,
        allowWhileAwaitingDm: true,
        load: async () => {
            const { createRefreshSourcesMutation, refreshSourcesSchema } =
                await import(
                    '@/lib/server/battles/mutations/refresh-sources/refresh-sources-mutation'
                );

            return {
                schema: refreshSourcesSchema,
                mutate: createRefreshSourcesMutation(),
            };
        },
    }),
    reset: operation({
        access: DM,
        requireStatus: undefined,
        allowWhileAwaitingDm: true,
        allowWhileCritPending: true,
        load: async () => {
            const { resetMutation } = await import(
                '@/lib/server/battles/mutations/reset/reset-mutation'
            );

            return { mutate: resetMutation };
        },
    }),
    'reveal-participant': operation({
        access: DM,
        allowWhileAwaitingDm: true,
        load: async () => {
            const { revealParticipantMutation, revealParticipantSchema } =
                await import(
                    '@/lib/server/battles/mutations/reveal-participant/reveal-participant-mutation'
                );

            return {
                schema: revealParticipantSchema,
                mutate: revealParticipantMutation,
            };
        },
    }),
    rollback: operation({
        access: DM,
        requireStatus: undefined,
        allowWhileAwaitingDm: true,
        allowWhileCritPending: true,
        load: async () => {
            const { createRollbackMutation, rollbackSchema } = await import(
                '@/lib/server/battles/mutations/rollback/rollback-mutation'
            );

            return { schema: rollbackSchema, mutate: createRollbackMutation() };
        },
    }),
    'scale-units': operation({
        access: DM,
        rateLimitScope: 'participantPatch',
        load: async () => {
            const { scaleUnitsMutation, scaleUnitsSchema } = await import(
                '@/lib/server/battles/mutations/scale-units/scale-units-mutation'
            );

            return { schema: scaleUnitsSchema, mutate: scaleUnitsMutation };
        },
    }),
    spell: operation({
        access: MEMBER,
        blockedByMode: true,
        rateLimitScope: 'spell',
        dryRun: (body) => body.preview === true,
        load: async () => {
            const { createSpellMutation } = await import(
                '@/lib/server/battles/mutations/spell/spell-mutation'
            );

            return { schema: castSpellSchema, mutate: createSpellMutation() };
        },
    }),
    start: operation({
        access: DM,
        requireStatus: BattleStatus.PREPARED,
        load: async () => {
            const { createStartMutation } = await import(
                '@/lib/server/battles/mutations/start/start-mutation'
            );

            return { mutate: createStartMutation() };
        },
    }),
    'unit-control': operation({
        access: DM,
        rateLimitScope: 'participantPatch',
        load: async () => {
            const { unitControlMutation, unitControlSchema } = await import(
                '@/lib/server/battles/mutations/unit-control/unit-control-mutation'
            );

            return { schema: unitControlSchema, mutate: unitControlMutation };
        },
    }),
    'participants.patch': operation({
        access: DM,
        allowWhileAwaitingDm: true,
        rateLimitScope: 'participantPatch',
        load: async ({ participantId }: BattleOperationParams) => {
            const { patchParticipantMutation } = await import(
                '@/lib/server/battles/mutations/participants/patch-participant-mutation'
            );

            if (!participantId)
                throw new ContentError(
                    API_ERRORS.BATTLE_PARTICIPANT_ID_REQUIRED,
                    400
                );

            return {
                schema: patchParticipantSchema,
                mutate: (ctx, body) =>
                    patchParticipantMutation(ctx, participantId, body),
            };
        },
    }),
};

/** The HTTP and actor entry points consume these same schemas, guards and mutations. */
export async function getBattleOperation(
    name: string,
    params: BattleOperationParams
): Promise<Definition> {
    if (Object.hasOwn(OPERATIONS, name)) return OPERATIONS[name](params);

    const system = systemBattleOperation(name);

    if (!system)
        throw new BattleAccessError(404, API_ERRORS.BATTLE_UNKNOWN_OPERATION);

    const { missing, ...settings } = system.settings;

    return operation({
        ...settings,
        load: () => loadSystemOperation(name, missing),
    })(params);
}

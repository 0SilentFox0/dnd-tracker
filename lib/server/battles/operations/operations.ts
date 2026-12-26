import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import {
    abilityActionSchema,
    attackBodySchema,
    auraZoneSchema,
    bonusActionSchema,
    castSpellSchema,
    checkRollSchema,
    counterWindowSchema,
    mazeActionSchema,
    mazeMarkSchema,
    moveSchema,
    nextTurnSchema,
    patchParticipantSchema,
    zoneMoveSchema,
} from '@/lib/schemas/battle/battles';
import {
    planResolveBodySchema,
    planUpdateBodySchema,
} from '@/lib/schemas/battle/plan';
import { sensorMoveSchema } from '@/lib/schemas/battle/sensors';
import { MAP_OPERATIONS } from '@/lib/server/battles/operations/map-operations';
import {
    type BattleOperationParams,
    type Definition,
    type Loaded,
    type Loader,
    operation,
} from '@/lib/server/battles/operations/operation-factory';
import { loadSystemOperation } from '@/lib/server/battles/operations/system-operations';
import { ContentError } from '@/lib/server/content/errors';
import { systemBattleOperation } from '@/lib/server/systems/lookup';
import { BattleAccess } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleAccessError } from '@/lib/utils/battle/store';

const { DM, MEMBER, CURRENT_CONTROLLER } = BattleAccess;

const abilityOperation = <T,>(load: () => Promise<Loaded<T>>) =>
    operation({
        access: MEMBER,
        blockedByMode: true,
        rateLimitScope: 'abilityAction',
        load,
    });

const OPERATIONS: Record<string, Loader> = {
    ...MAP_OPERATIONS,
    'ability-action': abilityOperation(async () => {
        const { abilityActionMutation } = await import(
            '@/lib/server/battles/mutations/ability-action/ability-action-mutation'
        );

        return {
            schema: abilityActionSchema,
            mutate: abilityActionMutation,
        };
    }),
    // allowed in every waiting state: the pause must not deadlock a battle
    'check-roll': operation({
        access: MEMBER,
        allowWhileAwaitingDm: true,
        allowWhileCheckPending: true,
        allowWhileCritPending: true,
        rateLimitScope: 'abilityAction',
        load: async () => {
            const { checkRollMutation } = await import(
                '@/lib/server/battles/mutations/check-roll/check-roll-mutation'
            );

            return { schema: checkRollSchema, mutate: checkRollMutation };
        },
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
        allowWhileCheckPending: true,
        rateLimitScope: 'participantPatch',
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
        allowWhileCheckPending: true,
        rateLimitScope: 'default',
        load: async () => {
            const { completeBattleSchema, completeMutation } = await import(
                '@/lib/server/battles/mutations/complete/complete-mutation'
            );

            return { schema: completeBattleSchema, mutate: completeMutation };
        },
    }),
    conditions: operation({
        access: DM,
        rateLimitScope: 'participantPatch',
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
        rateLimitScope: 'participantPatch',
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
        rateLimitScope: 'participantPatch',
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
    'plan-update': operation({
        access: DM,
        requireStatus: [BattleStatus.PREPARED, BattleStatus.ACTIVE],
        allowWhileAwaitingDm: true,
        allowWhileCritPending: true,
        rateLimitScope: 'plan',
        maxBodyBytes: BODY_LIMITS.battleMap,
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
        allowWhileCheckPending: true,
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
        rateLimitScope: 'bonusAction',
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
        rateLimitScope: 'default',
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
        allowWhileCheckPending: true,
        rateLimitScope: 'default',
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
        rateLimitScope: 'participantPatch',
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
        allowWhileCheckPending: true,
        rateLimitScope: 'default',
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
        respond: 'response',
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
        rateLimitScope: 'default',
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
        allowWhileCheckPending: true,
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

export const CORE_BATTLE_OPERATIONS: readonly string[] =
    Object.keys(OPERATIONS);

export const battleOperationScope = (
    name: string
): Definition['rateLimitScope'] =>
    Object.hasOwn(OPERATIONS, name)
        ? OPERATIONS[name].rateLimitScope
        : systemBattleOperation(name)?.settings.rateLimitScope;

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

import type { SystemServer } from '@/lib/server/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

export const WFRP_BATTLE_ROUTES: NonNullable<SystemServer['battle']> = {
    'condition-test': {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.CONDITION_UNSUPPORTED,
        },
        load: async () => {
            const { conditionTestMutation, conditionTestSchema } = await import(
                '@/systems/wfrp/server/battle/condition-test-mutation'
            );

            return {
                schema: conditionTestSchema,
                mutate: conditionTestMutation,
            };
        },
    },
    'system-condition': {
        settings: {
            access: 'dm',
            rateLimitScope: 'participantPatch',
            missing: WFRP_ERRORS.CONDITION_UNSUPPORTED,
        },
        load: async () => {
            const { systemConditionMutation, systemConditionSchema } =
                await import(
                    '@/systems/wfrp/server/battle/system-condition-mutation'
                );

            return {
                schema: systemConditionSchema,
                mutate: systemConditionMutation,
            };
        },
    },
    'fortune-condition': {
        settings: {
            access: 'member',
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.FORTUNE_CONDITION_UNAVAILABLE,
        },
        load: async () => {
            const { fortuneConditionMutation, fortuneConditionSchema } =
                await import(
                    '@/systems/wfrp/server/battle/fortune-condition-mutation'
                );

            return {
                schema: fortuneConditionSchema,
                mutate: fortuneConditionMutation,
            };
        },
    },
    'fate-reaction': {
        settings: {
            access: 'member',
            allowWhileAwaitingDm: true,
            allowWhileCritPending: true,
            respond: 'wrapped',
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.FATE_REACTION_NONE,
        },
        load: async (deps) => {
            const { createFateReactionMutation, fateReactionSchema } =
                await import(
                    '@/systems/wfrp/server/battle/fate-reaction-mutation'
                );

            return {
                schema: fateReactionSchema,
                mutate: createFateReactionMutation(deps),
            };
        },
    },
    momentum: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { momentumMutation, momentumSchema } = await import(
                '@/systems/wfrp/server/battle/momentum-mutation'
            );

            return { schema: momentumSchema, mutate: momentumMutation };
        },
    },
    disengage: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { disengageMutation, disengageSchema } = await import(
                '@/systems/wfrp/server/battle/disengage-mutation'
            );

            return { schema: disengageSchema, mutate: disengageMutation };
        },
    },
    aim: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        load: async () => {
            const { aimMutation, aimSchema } = await import(
                '@/systems/wfrp/server/battle/aim-mutation'
            );

            return { schema: aimSchema, mutate: aimMutation };
        },
    },
    defensive: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        load: async () => {
            const { defensiveMutation, defensiveSchema } = await import(
                '@/systems/wfrp/server/battle/defensive-mutation'
            );

            return { schema: defensiveSchema, mutate: defensiveMutation };
        },
    },
    flee: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        load: async () => {
            const { fleeMutation, fleeSchema } = await import(
                '@/systems/wfrp/server/battle/flee-mutation'
            );

            return { schema: fleeSchema, mutate: fleeMutation };
        },
    },
    grapple: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { grappleMutation, grappleSchema } = await import(
                '@/systems/wfrp/server/battle/grapple-mutation'
            );

            return { schema: grappleSchema, mutate: grappleMutation };
        },
    },
    mounted: {
        settings: {
            access: 'dm',
            rateLimitScope: 'participantPatch',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        load: async () => {
            const { mountedMutation, mountedSchema } = await import(
                '@/systems/wfrp/server/battle/mounted-mutation'
            );

            return { schema: mountedSchema, mutate: mountedMutation };
        },
    },
    movement: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { movementMutation, movementSchema } = await import(
                '@/systems/wfrp/server/battle/movement-mutation'
            );

            return { schema: movementSchema, mutate: movementMutation };
        },
    },
    dispel: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { dispelMutation, dispelSchema } = await import(
                '@/systems/wfrp/server/battle/dispel-mutation'
            );

            return { schema: dispelSchema, mutate: dispelMutation };
        },
    },
    'sustain-zone': {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.BATTLE_CHANNEL_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { sustainZoneMutation, sustainZoneSchema } = await import(
                '@/systems/wfrp/server/battle/sustain-zone-mutation'
            );

            return { schema: sustainZoneSchema, mutate: sustainZoneMutation };
        },
    },
    frenzy: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { frenzyMutation, frenzySchema } = await import(
                '@/systems/wfrp/server/battle/frenzy-mutation'
            );

            return { schema: frenzySchema, mutate: frenzyMutation };
        },
    },
    intimidate: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { intimidateMutation, intimidateSchema } = await import(
                '@/systems/wfrp/server/battle/intimidate-mutation'
            );

            return {
                schema: intimidateSchema,
                mutate: intimidateMutation,
            };
        },
    },
    'talent-action': {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { talentActionMutation, talentActionSchema } = await import(
                '@/systems/wfrp/server/battle/talent-action-mutation'
            );

            return {
                schema: talentActionSchema,
                mutate: talentActionMutation,
            };
        },
    },
    passion: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        load: async () => {
            const { passionMutation, passionSchema } = await import(
                '@/systems/wfrp/server/battle/passion-mutation'
            );

            return { schema: passionSchema, mutate: passionMutation };
        },
    },
    malignant: {
        settings: {
            access: 'dm',
            rateLimitScope: 'participantPatch',
            missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED,
        },
        load: async () => {
            const { malignantMutation, malignantSchema } = await import(
                '@/systems/wfrp/server/battle/malignant-mutation'
            );

            return { schema: malignantSchema, mutate: malignantMutation };
        },
    },
    channel: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.BATTLE_CHANNEL_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { channelMutation, channelSchema } = await import(
                '@/systems/wfrp/server/battle/channel-mutation'
            );

            return { schema: channelSchema, mutate: channelMutation };
        },
    },
};

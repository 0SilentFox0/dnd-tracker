import type { SystemServer } from '@/lib/server/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

export const MAGIC_BATTLE_ROUTES: NonNullable<SystemServer['battle']> = {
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
};

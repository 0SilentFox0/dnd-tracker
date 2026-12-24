import type { SystemServer } from '@/lib/server/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/rules/public';

export const PSYCHOLOGY_BATTLE_ROUTES: NonNullable<SystemServer['battle']> = {
    frenzy: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.PSYCHOLOGY_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { frenzyMutation, frenzySchema } = await import(
                '@/systems/wfrppsychology/server/frenzy-mutation'
            );

            return { schema: frenzySchema, mutate: frenzyMutation };
        },
    },
    intimidate: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.PSYCHOLOGY_UNSUPPORTED,
        },
        serverDice: {
            placeholder: { serverRoll: true },
            roll: () => ({ serverRoll: true }),
        },
        load: async () => {
            const { intimidateMutation, intimidateSchema } = await import(
                '@/systems/wfrppsychology/server/intimidate-mutation'
            );

            return {
                schema: intimidateSchema,
                mutate: intimidateMutation,
            };
        },
    },
    passion: {
        settings: {
            access: 'member',
            blockedByMode: true,
            rateLimitScope: 'attack',
            missing: WFRP_ERRORS.PSYCHOLOGY_UNSUPPORTED,
        },
        load: async () => {
            const { passionMutation, passionSchema } = await import(
                '@/systems/wfrppsychology/server/passion-mutation'
            );

            return { schema: passionSchema, mutate: passionMutation };
        },
    },
};

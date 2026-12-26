import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import {
    mapBackgroundBodySchema,
    mapDoorToggleSchema,
    mapEdgeRemoveSchema,
    mapFogSchema,
    mapLightSchema,
    mapMotionSchema,
    mapMoveColorSchema,
    mapTerrainSchema,
    mapUpdateSchema,
    mapWallsSchema,
    mapWeatherSchema,
} from '@/lib/schemas/battle/battles';
import {
    type Loader,
    operation,
} from '@/lib/server/battles/operations/operation-factory';
import { BattleAccess } from '@/lib/utils/battle/pipeline/run-battle-mutation';

const { DM, MEMBER } = BattleAccess;

export const MAP_OPERATIONS: Record<string, Loader> = {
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
        maxBodyBytes: BODY_LIMITS.battleMap,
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
    'map-move-color': operation({
        access: DM,
        rateLimitScope: 'mapMoveColor',
        load: async () => {
            const { mapMoveColorMutation } = await import(
                '@/lib/server/battles/mutations/map-move-color/map-move-color-mutation'
            );

            return { schema: mapMoveColorSchema, mutate: mapMoveColorMutation };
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
                '@/lib/schemas/maps/look-parts'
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
};

import { WorldOperation } from './inputs';
import { requireOwnedMap, requireOwnedMarker } from './state-common';

import 'server-only';
import {
    createWorldMapSchema,
    createWorldMarkerSchema,
    updateWorldMapSchema,
    updateWorldMarkerSchema,
} from '@/lib/schemas/campaign/world';
import {
    assertLayerOnMap,
    assertMarkerUpdate,
} from '@/lib/server/world/map/marker-write';
import { assertMapCreate, assertMapUpdate } from '@/lib/server/world/map/write';

type Check = (
    campaignId: string,
    input: Record<string, unknown>
) => Promise<void>;

const WORLD_CHECKS: Partial<Record<WorldOperation, Check>> = {
    'maps.create': (campaignId, input) =>
        assertMapCreate(campaignId, createWorldMapSchema.parse(input)),
    'maps.update': async (campaignId, input) =>
        assertMapUpdate(
            campaignId,
            await requireOwnedMap(campaignId, String(input.mapId)),
            updateWorldMapSchema.parse(input.patch)
        ),
    'markers.create': (_campaignId, input) => {
        const { layerId, mapId } = createWorldMarkerSchema.parse(input);

        return assertLayerOnMap(layerId, mapId);
    },
    'markers.update': async (campaignId, input) =>
        assertMarkerUpdate(
            await requireOwnedMarker(campaignId, String(input.markerId)),
            updateWorldMarkerSchema.parse(input.patch)
        ),
};

/** The writers check again; here the DM is spared a proposal that cannot be applied. */
export const checkWorldAction: (
    operation: WorldOperation,
    ...args: Parameters<Check>
) => Promise<void> = async (operation, ...args) =>
    WORLD_CHECKS[operation]?.(...args);

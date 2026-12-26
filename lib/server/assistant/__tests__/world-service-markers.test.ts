import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ create: vi.fn(), findLayer: vi.fn() }));

vi.mock('@/lib/db', () => ({
    prisma: {
        worldMap: { findFirst: async () => ({ id: 'map1' }) },
        worldLayer: { findFirst: m.findLayer },
        $transaction: (fn: (tx: unknown) => unknown) =>
            fn({
                worldMarker: {
                    aggregate: async () => ({
                        _count: 0,
                        _max: { sortOrder: null },
                    }),
                    create: m.create,
                },
            }),
    },
}));
vi.mock('@/lib/server/world/lock', () => ({ lockWorldMap: vi.fn() }));
vi.mock('@/lib/server/world/map/store', () => ({
    toWorldMarker: (v: unknown) => v,
}));

import { writeMarkersCreate } from '../actions/world-service/writers-markers';

import { API_ERRORS } from '@/lib/constants/api-errors';

const emitWorldChanged = vi.fn();

const createZone = (over: object) =>
    writeMarkersCreate({
        campaignId: 'c1',
        input: {
            mapId: 'map1',
            kind: 'zone',
            x: 0.2,
            y: 0.2,
            name: 'Z',
            polygon: [
                [0.1, 0.1],
                [0.4, 0.1],
                [0.3, 0.4],
            ],
            ...over,
        },
        emitWorldChanged,
    } as never);

beforeEach(() => {
    vi.clearAllMocks();
    m.create.mockImplementation(({ data }: { data: object }) => ({
        id: 'k1',
        ...data,
    }));
});

describe('writeMarkersCreate', () => {
    it('writes labelMode and fillOpacity and leaves zone color null', async () => {
        await createZone({ labelMode: 'hidden', fillOpacity: 0.4 });

        expect(m.create.mock.calls[0][0].data).toMatchObject({
            color: null,
            labelMode: 'hidden',
            fillOpacity: 0.4,
        });
    });

    it('keeps the layer and the description of a zone', async () => {
        m.findLayer.mockResolvedValue({ id: 'l1' });

        await createZone({ layerId: 'l1', description: 'Ambush' });

        expect(m.create.mock.calls[0][0].data).toMatchObject({
            layerId: 'l1',
            description: 'Ambush',
        });
    });

    it('refuses a layer of another map', async () => {
        m.findLayer.mockResolvedValue(null);

        await expect(createZone({ layerId: 'l2' })).rejects.toMatchObject({
            message: API_ERRORS.WORLD_LAYER_NOT_FOUND,
            status: 404,
        });
        expect(m.create).not.toHaveBeenCalled();
        expect(emitWorldChanged).not.toHaveBeenCalled();
    });
});

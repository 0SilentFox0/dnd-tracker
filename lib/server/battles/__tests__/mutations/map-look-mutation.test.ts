import { beforeEach, describe, expect, it, vi } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { POST } from '@/app/api/campaigns/[id]/battles/[battleId]/map-look/route';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { mapLookBodySchema } from '@/lib/schemas/maps/look-parts';
import { mapLookMutation } from '@/lib/server/battles/mutations/map-look/map-look-mutation';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';
import { paintCells } from '@/lib/utils/battle/look/paint';
import {
    expectRejected,
    mazeMap,
    withMap,
} from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { BattleAccess } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { BattleMapConfig, MapLight, MapLook } from '@/types/battle/grid';

const runBattleMutation = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/battles/run-mutation', () => ({ runBattleMutation }));

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
    terrain: { '1:1': { kind: 'wall' } },
};

const ctx = (m: BattleMapConfig | null = map) => {
    const base = context({ participants: [hero, goblin], isDM: true });

    return { ...base, meta: { ...base.meta, map: m } };
};

const look: MapLook = {
    floor: DEFAULT_ART.floor,
    wall: 'brick',
    zones: [{ rect: { x: 1, y: 1, w: 2, h: 2 }, floor: DEFAULT_ART.floor }],
};

const lamp: MapLight = {
    x: 2,
    y: 2,
    radius: 4,
    color: '#ffaa55',
    intensity: 0.8,
    flicker: 0.2,
};

describe('map-look schema', () => {
    it('needs look or lights; look may be null', () => {
        expect(mapLookBodySchema.safeParse({}).success).toBe(false);
        expect(mapLookBodySchema.safeParse({ look: null }).success).toBe(true);
        expect(mapLookBodySchema.safeParse({ look }).success).toBe(true);
        expect(mapLookBodySchema.safeParse({ lights: [] }).success).toBe(true);
        expect(
            mapLookBodySchema.safeParse({ lights: [{ ...lamp, radius: 0 }] })
                .success
        ).toBe(false);
    });
});

describe('map-look mutation', () => {
    it('writes look into the scene map without events or participant changes', () => {
        const c = ctx();

        const out = mapLookMutation(c, { look });

        expect(out.scene?.map).toEqual({ ...map, look });
        expect(out.events).toEqual([]);
        expect(out.participants).toBe(c.participants);
        expect(out.pending).toBe(c.pending);
    });

    it('look null removes the key and leaves lights alone', () => {
        const out = mapLookMutation(ctx({ ...map, look, lights: [lamp] }), {
            look: null,
        });

        expect(out.scene?.map).toEqual({ ...map, lights: [lamp] });
        expect(out.scene?.map).not.toHaveProperty('look');
    });

    it('lights replace the list and leave look alone', () => {
        const other = { ...lamp, x: 5 };

        const out = mapLookMutation(ctx({ ...map, look, lights: [lamp] }), {
            lights: [other],
        });

        expect(out.scene?.map).toEqual({ ...map, look, lights: [other] });
    });

    it('rejects a lamp outside the map', () => {
        expectRejected(
            () => mapLookMutation(ctx(), { lights: [{ ...lamp, x: 10 }] }),
            API_ERRORS.BATTLE_LOOK_OUTSIDE
        );
        expectRejected(
            () => mapLookMutation(ctx(), { lights: [{ ...lamp, y: 5 }] }),
            API_ERRORS.BATTLE_LOOK_OUTSIDE
        );
    });

    it('rejects a zone that leaves the map', () => {
        expectRejected(
            () =>
                mapLookMutation(ctx(), {
                    look: {
                        ...look,
                        zones: [
                            { rect: { x: 9, y: 4, w: 2, h: 1 }, floor: look.floor },
                        ],
                    },
                }),
            API_ERRORS.BATTLE_LOOK_OUTSIDE
        );
    });

    it('rejects paint outside the map', () => {
        const { paint } = paintCells(
            { floor: look.floor, wall: 'brick' },
            [{ x: 12, y: 1 }],
            look.floor,
            { cols: 16, rows: 16 }
        );

        expectRejected(
            () => mapLookMutation(ctx(), { look: { ...look, paint } }),
            API_ERRORS.BATTLE_LOOK_OUTSIDE
        );
    });

    it('rejects a battle without a map', () => {
        expectRejected(
            () => mapLookMutation(ctx(null), { look }),
            API_ERRORS.BATTLE_NO_MAP
        );
    });

    it('rejects a battle with a map mode', () => {
        const c = withMap(
            context({ participants: [hero, goblin], isDM: true }),
            mazeMap({}, 8)
        );

        expectRejected(() => mapLookMutation(c, { look }), API_ERRORS.BATTLE_LOOK_IN_MODE);
    });
});

describe('map-look route', () => {
    beforeEach(() => runBattleMutation.mockReset());

    it('DM only, active battle only, own rate-limit scope', async () => {
        await POST(new Request('http://x', { method: 'POST', body: '{}' }), {
            params: Promise.resolve({ id: 'c1', battleId: 'b1' }),
        });

        expect(
            await getBattleOperation('map-look', { id: 'c1', battleId: 'b1' })
        ).toMatchObject({
            access: BattleAccess.DM,
            requireStatus: BattleStatus.ACTIVE,
            rateLimitScope: 'mapLook',
            schema: mapLookBodySchema,
            mutate: mapLookMutation,
        });
        expect(runBattleMutation).toHaveBeenCalledWith(
            expect.any(Request),
            expect.objectContaining({ operation: 'map-look' })
        );
    });
});

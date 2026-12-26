import { beforeEach, describe, expect, it, vi } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { POST } from '@/app/api/campaigns/[id]/battles/[battleId]/map-light/route';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { mapLightSchema } from '@/lib/schemas/battle/battles';
import { mapLightMutation } from '@/lib/server/battles/mutations/map-light/map-light-mutation';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';
import { BattleAccess } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError } from '@/lib/utils/battle/store';
import type { BattleMapConfig } from '@/types/battle/grid';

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

describe('map-light schema', () => {
    it('ambientLight is a level or null and required', () => {
        for (const v of ['bright', 'dim', 'darkness', null])
            expect(mapLightSchema.safeParse({ ambientLight: v }).success).toBe(
                true
            );

        expect(mapLightSchema.safeParse({}).success).toBe(false);
        expect(mapLightSchema.safeParse({ opacity: 0.3 }).success).toBe(true);
        expect(mapLightSchema.safeParse({ opacity: 1.5 }).success).toBe(false);
        expect(mapLightSchema.safeParse({ ambientLight: 'gloom' }).success).toBe(
            false
        );
    });
});

describe('map-light mutation', () => {
    it('sets ambient light in the scene map without events or participant changes', () => {
        const c = ctx();

        const out = mapLightMutation(c, { ambientLight: 'darkness' });

        expect(out.scene?.map).toEqual({ ...map, ambientLight: 'darkness' });
        expect(out.events).toEqual([]);
        expect(out.participants).toBe(c.participants);
        expect(out.pending).toBe(c.pending);
    });

    it('null removes the field from the map JSON', () => {
        const out = mapLightMutation(ctx({ ...map, ambientLight: 'dim' }), {
            ambientLight: null,
        });

        expect(out.scene?.map).toEqual(map);
        expect(out.scene?.map).not.toHaveProperty('ambientLight');
    });

    it('opacity writes map.opacity and leaves ambientLight alone', () => {
        const out = mapLightMutation(ctx({ ...map, ambientLight: 'dim' }), {
            opacity: 0.6,
        });

        expect(out.scene?.map).toEqual({
            ...map,
            ambientLight: 'dim',
            opacity: 0.6,
        });
    });

    it('rejects a battle without a map', () => {
        expect(() =>
            mapLightMutation(ctx(null), { ambientLight: 'dim' })
        ).toThrow(BattleRuleError);
        expect(() =>
            mapLightMutation(ctx(null), { ambientLight: 'dim' })
        ).toThrow(API_ERRORS.BATTLE_NO_MAP);
    });
});

describe('map-light route', () => {
    beforeEach(() => runBattleMutation.mockReset());

    it('DM only, active battle only, own rate-limit scope', async () => {
        await POST(new Request('http://x', { method: 'POST', body: '{}' }), {
            params: Promise.resolve({ id: 'c1', battleId: 'b1' }),
        });

        expect(
            await getBattleOperation('map-light', { id: 'c1', battleId: 'b1' })
        ).toMatchObject({
            access: BattleAccess.DM,
            requireStatus: BattleStatus.ACTIVE,
            rateLimitScope: 'mapLight',
            schema: mapLightSchema,
            mutate: mapLightMutation,
        });
        expect(runBattleMutation).toHaveBeenCalledWith(
            expect.any(Request),
            expect.objectContaining({ operation: 'map-light' })
        );
    });
});

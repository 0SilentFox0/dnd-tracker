import { beforeEach, describe, expect, it, vi } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { POST } from '@/app/api/campaigns/[id]/battles/[battleId]/map-move-color/route';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { mapMoveColorSchema } from '@/lib/schemas/battle/battles';
import { mapMoveColorMutation } from '@/lib/server/battles/mutations/map-move-color/map-move-color-mutation';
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
    weather: 'fog',
};

const ctx = (m: BattleMapConfig | null = map) => {
    const base = context({ participants: [hero, goblin], isDM: true });

    return { ...base, meta: { ...base.meta, map: m } };
};

describe('map-move-color schema', () => {
    it('accepts a hex colour or null', () => {
        expect(
            mapMoveColorSchema.safeParse({ moveColor: '#38D6E8' }).success
        ).toBe(true);
        expect(mapMoveColorSchema.safeParse({ moveColor: null }).success).toBe(
            true
        );
    });

    it.each(['red', '#fff', '#12345g', 'url(x)', '', 5])('rejects %s', (v) => {
        expect(mapMoveColorSchema.safeParse({ moveColor: v }).success).toBe(
            false
        );
    });
});

describe('map-move-color mutation', () => {
    it('stores a lower-cased colour and keeps the rest of the map', () => {
        const out = mapMoveColorMutation(ctx(), { moveColor: '#38D6E8' });

        expect(out.scene?.map).toEqual({ ...map, moveColor: '#38d6e8' });
        expect(out.events).toEqual([]);
    });

    it('null removes the key', () => {
        const out = mapMoveColorMutation(
            ctx({ ...map, moveColor: '#38d6e8' }),
            {
                moveColor: null,
            }
        );

        expect(out.scene?.map).toEqual(map);
        expect(out.scene?.map).not.toHaveProperty('moveColor');
    });

    it('rejects a battle without a map', () => {
        expect(() =>
            mapMoveColorMutation(ctx(null), { moveColor: null })
        ).toThrow(BattleRuleError);
        expect(() =>
            mapMoveColorMutation(ctx(null), { moveColor: null })
        ).toThrow(API_ERRORS.BATTLE_NO_MAP);
    });
});

describe('map-move-color route', () => {
    beforeEach(() => runBattleMutation.mockReset());

    it('DM only, active battle only, own rate limit scope', async () => {
        await POST(new Request('http://x', { method: 'POST', body: '{}' }), {
            params: Promise.resolve({ id: 'c1', battleId: 'b1' }),
        });

        expect(
            await getBattleOperation('map-move-color', {
                id: 'c1',
                battleId: 'b1',
            })
        ).toMatchObject({
            access: BattleAccess.DM,
            requireStatus: BattleStatus.ACTIVE,
            rateLimitScope: 'mapMoveColor',
            schema: mapMoveColorSchema,
            mutate: mapMoveColorMutation,
        });
        expect(runBattleMutation).toHaveBeenCalledWith(
            expect.any(Request),
            expect.objectContaining({ operation: 'map-move-color' })
        );
    });
});

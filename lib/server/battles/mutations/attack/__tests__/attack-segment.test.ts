import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import type { WallSegment } from '@/types/battle/grid';

const sword = {
    id: 'sword',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 20,
    damageDice: '1d8',
    damageType: 'fire',
};

const segment: WallSegment = {
    ac: 10,
    hp: 30,
    maxHp: 30,
    cells: ['3:3'],
    mods: {},
};

const hero = (() => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return {
        ...base,
        battleData: { ...base.battleData, attacks: [sword] },
    };
})();

const ctx = (over: Parameters<typeof context>[0] = {}) => {
    const c = context({ participants: [hero], ...over });

    c.meta.map = {
        cols: 8,
        rows: 8,
        background: null,
        opacity: 0.4,
        terrain: { '3:3': { kind: 'wall', segmentId: 'z:s0' } },
        wallSegments: { 'z:s0': segment },
    };

    return c;
};

describe('attack mutation on a wall segment', () => {
    it('damages the segment, spends the attack, returns the map', async () => {
        const out = await attackMutation(
            ctx(),
            attackBodySchema.parse({
                attackerId: 'hero',
                targetSegmentId: 'z:s0',
                attackId: 'sword',
                d20Roll: 15,
            })
        );

        const seg = out.scene?.map?.wallSegments?.['z:s0'];

        expect(seg?.hp).toBeLessThan(30);
        expect(out.events).toHaveLength(1);
        expect(out.participants[0].actionFlags.hasUsedAction).toBe(true);
    });

    it('rejects an unknown segment', async () => {
        await expect(
            attackMutation(
                ctx(),
                attackBodySchema.parse({
                    attackerId: 'hero',
                    targetSegmentId: 'nope',
                    attackId: 'sword',
                    d20Roll: 15,
                })
            )
        ).rejects.toThrow();
    });

    it('rejects a segment together with a participant', () => {
        expect(
            attackBodySchema.safeParse({
                attackerId: 'hero',
                targetId: 'gob',
                targetSegmentId: 'z:s0',
                d20Roll: 15,
            }).success
        ).toBe(false);
    });
});

const body = (over: Record<string, unknown> = {}) =>
    attackBodySchema.parse({
        attackerId: 'hero',
        targetSegmentId: 'z:s0',
        attackId: 'sword',
        d20Roll: 15,
        ...over,
    });

const placed = (x: number, over: Partial<typeof hero> = {}) => ({
    ...hero,
    ...over,
    battleData: {
        ...hero.battleData,
        ...over.battleData,
        position: { x, y: 3 },
    },
});

describe('attack mutation on a wall segment: guards', () => {
    it('rejects a caller who does not control the attacker', async () => {
        await expect(
            attackMutation(ctx({ userId: 'user-2' }), body())
        ).rejects.toMatchObject({ status: 403 });
    });

    it('rejects an attack off turn', async () => {
        const other = participant('other', { controlledBy: 'user-2' });

        await expect(
            attackMutation(ctx({ participants: [other, hero] }), body())
        ).rejects.toThrow();
    });

    it('rejects when the action is already used', async () => {
        const used = {
            ...hero,
            actionFlags: { ...hero.actionFlags, hasUsedAction: true },
        };

        await expect(
            attackMutation(ctx({ participants: [used] }), body())
        ).rejects.toMatchObject({ code: 'action_used' });
    });

    it('rejects a roll above the die', async () => {
        await expect(
            attackMutation(ctx(), body({ d20Roll: 100 }))
        ).rejects.toMatchObject({ code: 'invalid_dice' });
    });

    it('rejects the off hand', async () => {
        await expect(
            attackMutation(ctx(), body({ secondary: true }))
        ).rejects.toMatchObject({ code: 'action_rejected' });
    });

    it('rejects a melee attack from out of reach', async () => {
        await expect(
            attackMutation(ctx({ participants: [placed(7)] }), body())
        ).rejects.toMatchObject({ code: 'action_rejected' });
    });

    it('allows a melee attack from an adjacent cell', async () => {
        const out = await attackMutation(
            ctx({ participants: [placed(4)] }),
            body()
        );

        expect(out.participants[0].actionFlags.hasUsedAction).toBe(true);
    });

    it('does not refill the pool once the action is spent', async () => {
        const first = await attackMutation(ctx(), body());

        await expect(
            attackMutation(ctx({ participants: first.participants }), body())
        ).rejects.toMatchObject({ code: 'action_used' });
    });
});

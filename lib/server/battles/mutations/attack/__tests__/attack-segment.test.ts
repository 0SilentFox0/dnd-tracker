import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battles';
import { context, participant } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import type { WallSegment } from '@/types/battle-grid';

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

const ctx = () => {
    const c = context({ participants: [hero] });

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

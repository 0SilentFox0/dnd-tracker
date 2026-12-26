import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyLeaveMap } from '@/lib/utils/abilities/registry/effects/movement/leave-map';
import { applyPush } from '@/lib/utils/abilities/registry/effects/movement/push';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleMapConfig } from '@/types/battle/grid';

const warded = (): BattleMapConfig => {
    const map = testMap(12, 8);

    return {
        ...map,
        terrain: { '5:5': { kind: 'hazard', zoneId: 'z' } },
        spellZones: {
            z: {
                casterId: 'c',
                spellId: 'forbiddance',
                spellName: 'Forbiddance',
                side: 'all',
                triggers: {},
                blocksTeleport: { dir: 'in' },
            },
        },
    } as unknown as BattleMapConfig;
};

const caster = placed('c', { side: ParticipantSide.ALLY, at: { x: 0, y: 3 } });

const base = (effect: Record<string, unknown>, map: BattleMapConfig, aim?: { x: number; y: number }) => ({
    participants: [caster, placed('t', { at: { x: 8, y: 3 } })],
    ability: resolved({ id: 'a', name: 'A', effects: [] } as never),
    effectIndex: 0,
    ownerId: 'c',
    effect: effect as never,
    targetIds: ['t'],
    event: { type: 'turnStart', actorId: 'c' } as never,
    ctx: { rules: DEFAULT_RULES as never, round: 1, rng: seq(0.5), map, aim },
});

describe('teleport wards on forced moves', () => {
    const tele = { kind: 'push', from: 'caster', feet: 30, mode: 'toCell', teleport: true };

    it('a forced teleport into the ward does nothing', () => {
        const r = applyPush(base(tele, warded(), { x: 5, y: 5 }));

        expect(r.participants.find((p) => p.basicInfo.id === 't')?.battleData.position).toEqual({ x: 8, y: 3 });
        expect(JSON.stringify(r.messages)).toContain('teleportWarded');
    });

    it('the same teleport outside the ward works', () => {
        const r = applyPush(base(tele, warded(), { x: 6, y: 5 }));

        expect(r.participants.find((p) => p.basicInfo.id === 't')?.battleData.position).toEqual({ x: 6, y: 5 });
    });

    it('banishing a creature standing in an exit-warded zone fails; engulfing is not a teleport', () => {
        const map = warded();

        map.spellZones!.z.blocksTeleport = { dir: 'out' };
        map.terrain = { '8:3': { kind: 'hazard', zoneId: 'z' } } as never;

        const banish = applyLeaveMap(base({ kind: 'leaveMap', mode: 'banish', duration: { rounds: 10 } }, map));

        expect(banish.participants.find((p) => p.basicInfo.id === 't')?.battleData.activeEffects).toEqual([]);

        const engulf = applyLeaveMap(base({ kind: 'leaveMap', mode: 'engulfed', duration: { rounds: 10 } }, map));

        expect(engulf.participants.find((p) => p.basicInfo.id === 't')?.battleData.activeEffects).toHaveLength(1);
    });
});

import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyPush } from '@/lib/utils/abilities/registry/effects/movement/push';
import { NonRandomEffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { GridPoint } from '@/types/battle/grid';

const caster = placed('c', { side: ParticipantSide.ALLY, at: { x: 0, y: 3 } });

const run = (
    effect: Record<string, unknown>,
    at: number,
    aim?: GridPoint
) => {
    const t = placed('t', { at: { x: at, y: 3 } });

    const r = applyPush({
        participants: [caster, t],
        ability: resolved({ id: 'a', name: 'A', effects: [] } as never),
        effectIndex: 0,
        ownerId: 'c',
        effect: { kind: 'push', from: 'caster', ...effect } as never,
        targetIds: ['t'],
        event: { type: 'turnStart', actorId: 'c' } as never,
        ctx: {
            rules: WFRP_RULES as never,
            round: 1,
            rng: seq(0.5),
            map: testMap(12, 8),
            aim,
        },
    });

    return r.participants.find((p) => p.basicInfo.id === 't')!.battleData
        .position;
};

describe('push modes', () => {
    it('old row (no mode) pushes away', () => {
        expect(run({ feet: 10 }, 1)).toEqual({ x: 3, y: 3 });
    });

    it('toward pulls to adjacent', () => {
        expect(run({ feet: 30, mode: 'toward' }, 6)).toEqual({ x: 1, y: 3 });
    });

    it('toCell moves toward aim', () => {
        expect(
            run({ feet: 10, mode: 'toCell' }, 8, { x: 2, y: 3 })
        ).toEqual({ x: 6, y: 3 });
    });

    it('teleport places at aim within range', () => {
        expect(
            run({ feet: 30, mode: 'toCell', teleport: true }, 8, {
                x: 5,
                y: 5,
            })
        ).toEqual({ x: 5, y: 5 });
    });

    it('teleport without aim does not move', () => {
        expect(
            run({ feet: 30, mode: 'toCell', teleport: true }, 8)
        ).toEqual({ x: 8, y: 3 });
    });
});

describe('schema', () => {
    it('accepts an old push row and the new fields', () => {
        const parse = (e: object) =>
            NonRandomEffectSchema.safeParse(e).success;

        expect(parse({ kind: 'push', feet: 10, from: 'caster' })).toBe(true);
        expect(
            parse({
                kind: 'push',
                feet: 10,
                from: 'caster',
                mode: 'toCell',
                teleport: true,
            })
        ).toBe(true);
    });
});

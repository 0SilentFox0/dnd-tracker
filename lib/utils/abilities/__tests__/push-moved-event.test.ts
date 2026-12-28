import { describe, expect, it } from 'vitest';

import { makeParticipant as bareParticipant, resolved, seq } from './fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { courageIn, withCourage } from '@/lib/test/courage';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const makeParticipant = (opts: Parameters<typeof bareParticipant>[0]) =>
    withCourage(bareParticipant(opts), 0);

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
};

const at = (p: BattleParticipant, position: GridPoint): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position },
});

const shove = resolved({
    trigger: { event: 'hit', role: 'attacker' },
    effects: [
        { kind: 'push', feet: 10, from: 'caster', target: 'eventTarget' },
    ],
});

const observer = () =>
    resolved({
        trigger: { event: 'moved', cause: 'forced' },
        effects: [
            {
                kind: 'changeScale',
                scale: 'courage',
                op: 'add',
                amount: 1,
                target: 'self',
            },
        ],
    });

function run(targetAt: GridPoint) {
    const owner = at(makeParticipant({ id: 'a', abilities: [shove] }), {
        x: 3,
        y: 2,
    });

    const target = at(
        makeParticipant({
            id: 't',
            side: ParticipantSide.ENEMY,
            abilities: [observer()],
        }),
        targetAt
    );

    return runAbilities(
        [owner, target],
        {
            type: 'hit',
            actorId: 'a',
            targetId: 't',
            attackKind: 'melee',
            damage: 1,
        },
        { rules: DEFAULT_RULES, round: 1, rng: seq(0.5), map }
    );
}

const moraleOf = (r: ReturnType<typeof run>) =>
    courageIn(r.participants.find((p) => p.basicInfo.id === 't'));

describe('push fires moved', () => {
    it('a 10 ft push fires moved forced=true for the pushed target', () => {
        const r = run({ x: 4, y: 2 });

        expect(
            r.participants.find((p) => p.basicInfo.id === 't')?.battleData
                .position
        ).not.toEqual({ x: 4, y: 2 });
        expect(moraleOf(r)).toBe(1);
    });

    it('a push blocked by the map edge fires nothing', () => {
        const r = run({ x: 9, y: 2 });

        expect(moraleOf(r)).toBe(0);
    });
});

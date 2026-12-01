import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { pickWeighted } from '@/lib/utils/abilities/registry/effects/forced';
import type { Effect, NonRandomEffect } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const flat = (n: number): NonRandomEffect => ({
    kind: 'modifyStat',
    stat: 'armor',
    flat: n,
    duration: { rounds: 1 },
    target: 'self',
});

function run(effect: Effect, rng: number) {
    const ps = [
        makeParticipant({ id: 'o' }),
        makeParticipant({ id: 't', side: ParticipantSide.ENEMY }),
    ];

    return applyEffect({
        participants: ps,
        ability: resolved({
            trigger: { event: 'turnStart' },
            effects: [effect],
        }),
        effectIndex: 0,
        ownerId: 'o',
        effect,
        targetIds: ['o'],
        event: { type: 'turnStart', actorId: 'o' },
        ctx: { round: 1, rng: seq(rng), rules: DEFAULT_RULES },
    });
}

describe('randomOf weights', () => {
    const options = [flat(1), flat(2), flat(3), flat(4)];

    const weights = [1, 5, 2, 2];

    it.each([
        [0.0, 0, 1],
        [0.15, 1, 2],
        [0.65, 2, 7],
        [0.95, 3, 10],
    ])('rng %s picks option %s (roll %s)', (rng, idx, roll) => {
        const picked = pickWeighted(options, weights, () => rng);

        expect(picked.option).toBe(options[idx]);
        expect(picked.roll).toBe(roll);
        expect(picked.sides).toBe(10);
    });

    it('logs the roll with sides 10', () => {
        const r = run({ kind: 'randomOf', options, weights }, 0.95);

        const first = r.messages[0];

        expect(JSON.stringify(first)).toContain('randomOfRoll');
        expect(JSON.stringify(first)).toContain('10');
        expect(
            r.participants[0].battleData.activeEffects[0].effects
        ).toBeDefined();
    });

    it('without weights stays uniform and rolls nothing', () => {
        const picked = pickWeighted(options, undefined, () => 0.99);

        expect(picked.option).toBe(options[3]);
        expect(picked.roll).toBeUndefined();

        const r = run({ kind: 'randomOf', options }, 0.0);

        expect(JSON.stringify(r.messages)).not.toContain('randomOfRoll');
    });
});

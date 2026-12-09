import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect, NonRandomEffect } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const armor = (n: number): NonRandomEffect => ({
    kind: 'modifyStat',
    stat: 'armor',
    flat: n,
    duration: { rounds: 1 },
});

const run = (effect: Effect, ...rolls: number[]) => {
    const ps = ['a', 'b', 'c'].map((id) => makeParticipant({ id }));

    return applyEffect({
        participants: ps,
        ability: resolved({
            trigger: { event: 'turnStart' },
            effects: [effect],
        }),
        effectIndex: 0,
        ownerId: 'a',
        effect,
        targetIds: ['a', 'b', 'c'],
        event: { type: 'turnStart', actorId: 'a' },
        ctx: { round: 1, rng: seq(...rolls), rules: DEFAULT_RULES },
    });
};

const armorOf = (r: ReturnType<typeof run>, id: string) =>
    JSON.stringify(
        r.participants.find((p) => p.basicInfo.id === id)?.battleData
            .activeEffects
    );

describe('randomOf perTarget', () => {
    const options = [armor(1), armor(2), armor(3)];

    it('rolls separately for each target', () => {
        const r = run(
            { kind: 'randomOf', options, perTarget: true },
            0.0,
            0.4,
            0.9
        );

        expect(armorOf(r, 'a')).toContain('"flat":1');
        expect(armorOf(r, 'b')).toContain('"flat":2');
        expect(armorOf(r, 'c')).toContain('"flat":3');
    });

    it('without perTarget one pick covers every target', () => {
        const r = run({ kind: 'randomOf', options }, 0.4, 0.9, 0.0);

        for (const id of ['a', 'b', 'c'])
            expect(armorOf(r, id)).toContain('"flat":2');
    });
});

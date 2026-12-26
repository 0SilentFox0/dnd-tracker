import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { packAbility } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

describe('Вишкіл війська', () => {
    it('дає +1 до моралі раз на сторону, а не на кожного юніта раси', () => {
        const drill = packAbility('races', 'humans', 'humans-army-drill');

        const ps = ['a', 'b', 'c'].map((id) =>
            makeParticipant({
                id,
                abilities: [resolved(drill, { type: 'race', id: 'humans' })],
            })
        );

        const { participants, messages } = runAbilities(
            ps,
            { type: 'battleStart' },
            { rules: DEFAULT_RULES, round: 1, rng: seq(0.5) }
        );

        expect(messages).toHaveLength(1);

        for (const p of participants)
            expect(
                collectModifiers(participants, p.basicInfo.id, {
                    stat: 'scale',
                    scale: 'courage',
                }).flat
            ).toBe(1);
    });
});

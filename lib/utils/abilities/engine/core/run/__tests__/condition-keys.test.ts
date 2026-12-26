import { describe, expect, it } from 'vitest';

import { conditionKeysOf } from '@/lib/utils/abilities/engine/core/run/condition-keys';

describe('conditionKeysOf', () => {
    it('finds conditions inside when, randomOf and chooseOne', () => {
        expect(
            conditionKeysOf([
                { kind: 'applyCondition', condition: 'poisoned' },
                {
                    kind: 'when',
                    then: [{ kind: 'applyCondition', condition: 'blinded' }],
                    else: [{ kind: 'dealDamage' }],
                } as never,
                {
                    kind: 'chooseOne',
                    options: [{ kind: 'applyCondition', condition: 'prone' }],
                },
            ])
        ).toEqual(['poisoned', 'blinded', 'prone']);
    });
});

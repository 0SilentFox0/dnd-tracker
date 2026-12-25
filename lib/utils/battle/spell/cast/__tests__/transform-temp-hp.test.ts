import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { transformRequests } from '@/lib/utils/battle/spell/cast/transform';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

const forms = (key: string, hpMode?: 'tempHp') => {
    const effect: SpellEffect = {
        kind: 'transform',
        unitId: 'wolf',
        revertAtZero: true,
        duration: { rounds: 10 },
        ...(hpMode && { hpMode }),
    };

    const state = {
        caster: makeParticipant({ id: 'c' }),
        targetIds: ['t'],
        outcomes: new Map([['t', {}]]),
        spell: { id: 's', name: 'Form' },
        rng: () => 0,
        flow: { ctx: { rules: { ...DEFAULT_RULES, system: { key } } } },
    } as unknown as SpellCastState;

    return transformRequests(state, [effect], 1, 'cast');
};

describe('a transformation that gives temporary hit points', () => {
    it('does nothing in a base without them', () => {
        expect(forms('wfrp', 'tempHp')).toEqual([]);
        expect(forms('wfrp')).toHaveLength(1);
    });

    it('works in d20 and in the bare base', () => {
        expect(forms('d20', 'tempHp')).toHaveLength(1);
        expect(forms('dnd5e', 'tempHp')).toHaveLength(1);
    });
});

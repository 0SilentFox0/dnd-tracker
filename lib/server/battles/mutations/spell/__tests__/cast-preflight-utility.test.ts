import { describe, expect, it } from 'vitest';

import { assertSpellRequestAllowed } from '../cast-preflight';

import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';

const ctx = { isDM: false } as unknown as BattleMutationContext;

const check = (executionMode?: 'manual' | 'utility' | 'native') =>
    assertSpellRequestAllowed(
        ctx,
        { spellId: 's' } as unknown as SpellRequestData,
        {
            executionMode,
            effects: [],
        } as never
    );

describe('assertSpellRequestAllowed execution mode', () => {
    it('lets utility and native through', () => {
        expect(() => check('utility')).not.toThrow();
        expect(() => check('native')).not.toThrow();
    });

    it('rejects manual', () => {
        expect(() => check('manual')).toThrow();
    });
});

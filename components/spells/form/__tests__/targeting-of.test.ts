import { describe, expect, it } from 'vitest';

import { targetingOf } from '../targeting-of';

describe('targetingOf', () => {
    it('carries the target filter between the kinds that show it', () => {
        const filter = { creatureTypes: ['humanoid'] };

        const ally = { kind: 'ally' as const, filter };

        expect(targetingOf('enemy', ally)).toMatchObject({ filter });
        expect(targetingOf('area', ally)).toMatchObject({ filter });
        expect(targetingOf('template', ally)).toMatchObject({ filter });
        expect(targetingOf('self', ally)).toEqual({ kind: 'self' });
    });
});

import { describe, expect, it } from 'vitest';

import { statsInComposition } from '@/lib/utils/abilities/editor';
import { composition } from '@/lib/utils/rules/systems/catalog';

describe('statsInComposition', () => {
    it('keeps wfrp stats out of a d20 composition and morale behind its module', () => {
        const d20 = statsInComposition(composition({ key: 'dnd5e' }));

        expect(d20).not.toContain('wfrpWs');
        expect(d20).toContain('armor');
        expect(d20).not.toContain('morale');

        expect(
            statsInComposition(composition({ key: 'dnd5e', modules: ['morale'] }))
        ).toContain('morale');
    });

    it('offers wfrp stats to a wfrp composition without morale', () => {
        const wfrp = statsInComposition(composition({ key: 'wfrp' }));

        expect(wfrp).toContain('wfrpWs');
        expect(wfrp).not.toContain('morale');
    });
});

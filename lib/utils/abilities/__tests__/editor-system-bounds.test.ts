import { describe, expect, it } from 'vitest';

import '@/lib/zod/locale';
import { validateAbilities } from '@/lib/utils/abilities/editor-validation';

const ability = (dc: number) => ({
    id: 'a',
    name: 'Удар',
    trigger: { event: 'action' },
    save: { ability: 'dexterity', dc },
    effects: [{ kind: 'note', text: 'x' }],
});

const issuesOf = (dc: number, stored?: unknown[]) =>
    validateAbilities([ability(dc)], {
        limits: { rules: undefined, stored },
    }).errorsByPath['0.save.dc'];

describe('validateAbilities: bounds of the system', () => {
    it.each([45, 70])(
        'a DC of %i is told the bound of the system once',
        (dc) => {
            expect(issuesOf(dc)).toEqual([
                expect.objectContaining({
                    params: expect.objectContaining({ maximum: 30 }),
                }),
            ]);
        }
    );

    it('an unchanged stored value is not reported', () => {
        expect(issuesOf(45, [ability(45)])).toBeUndefined();
        expect(issuesOf(46, [ability(45)])).toHaveLength(1);
    });
});

import type { Feat } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { toFeatEditData } from '@/lib/utils/feats/row';

const broken = { id: 'a1', name: 'From a gone release' };

describe('the feat editor over a stored row', () => {
    it('is given the abilities it cannot read, with the issue', () => {
        const feat = toFeatEditData({
            id: 'f1',
            name: 'Lucky',
            type: 'general',
            abilities: [broken],
            choices: [
                {
                    id: 'c1',
                    label: 'Pick',
                    kind: 'option',
                    options: [{ id: 'o1', name: 'O', abilities: [broken] }],
                },
            ],
        } as unknown as Feat);

        expect(feat.abilities).toEqual([broken]);
        expect(feat.abilityIssues).not.toEqual([]);
        expect(feat.choices?.[0].options?.[0].abilities).toEqual([broken]);
    });
});

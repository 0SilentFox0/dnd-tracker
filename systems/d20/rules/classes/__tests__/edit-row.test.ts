import type { GameClass } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { toGameClassEditData } from '@/systems/d20/rules/classes/row';

const broken = { id: 'a1', name: 'From a gone release' };

const features = [{ level: 1, abilities: [broken] }];

describe('the class editor over a stored row', () => {
    it('is given the feature abilities it cannot read', () => {
        const data = toGameClassEditData({
            id: 'k1',
            name: 'Fighter',
            hitDie: 10,
            features,
            subclasses: [{ id: 's1', name: 'Champion', features }],
        } as unknown as GameClass);

        expect(data.features[0].abilities).toEqual([broken]);
        expect(data.subclasses[0].features[0].abilities).toEqual([broken]);
    });
});

import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import {
    creature,
    withData,
    world,
} from '@/lib/server/battles/mutations/check-roll/__tests__/world';
import { courageIn, withCourage } from '@/lib/test/courage';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { parseRules } from '@/lib/utils/rules/schema';

const off = parseRules({
    system: { key: 'homm' },
    morale: { enabled: false, cap: 3 },
});

describe('courage switched off', () => {
    it('asks nothing, even of a creature with a floor over zero', async () => {
        const floor = resolved({
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'flag',
                    flag: 'scaleFloor',
                    scale: 'courage',
                    value: 1,
                },
            ],
        } as never);

        const hero = withData(creature('hero', { player: 'u1' }), {
            resolvedAbilities: [...mechanicAbilities(off, 'heroes'), floor],
        });

        const w = world(
            [creature('goblin', { enemy: true }), withCourage(hero, -3)],
            {},
            { rules: off }
        );

        expect((await w.send('next-turn')).status).toBe(200);
        expect(openChecksOf(w.get('hero'))).toEqual([]);
        expect(courageIn(w.get('hero'))).toBe(-3);
    });
});

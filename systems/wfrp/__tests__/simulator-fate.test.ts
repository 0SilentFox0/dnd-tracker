import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { playBattle } from '@/lib/workers/battle-sim/table';
import { fighter, SWORD, unit } from '@/systems/wfrp/__tests__/golden/fighters';
import { grimRules } from '@/systems/wfrp/__tests__/golden/grim-pack';
import { withWfrpState } from '@/systems/wfrp/rules/state';

const SEEDS = 12;

async function battles(fate: number) {
    const heroes = await Promise.all(
        ['ada', 'bo'].map(async (id) =>
            withWfrpState(await fighter('canon5e', id, SWORD), { fate })
        )
    );

    const foes = await Promise.all(
        ['e1', 'e2', 'e3', 'e4'].map((id) =>
            unit('canon5e', id, 'Scarred Brute')
        )
    );

    const side = {
        rules: grimRules('canon5e'),
        fighters: [...heroes, ...foes],
        inputs: {},
    };

    const played = [];

    for (let seed = 0; seed < SEEDS; seed++)
        played.push(await playBattle(side, [], seed));

    return played;
}

describe('a simulated battle of heroes with Fate', () => {
    it('lands the hits nobody spends Fate on', async () => {
        const played = await battles(1);

        const shares = played.flatMap((b) => b.heroes.map((h) => h.hpShare));

        expect(Math.min(...shares)).toBeLessThan(1);
        expect(played.filter((b) => b.dropped)).toEqual([]);
        expect(played).toEqual(await battles(0));
    });
});

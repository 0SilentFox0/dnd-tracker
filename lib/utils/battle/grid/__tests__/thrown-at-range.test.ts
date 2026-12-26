import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { isThrownAtRange } from '@/lib/utils/battle/grid/reach/reach-check';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack } from '@/types/battle';

const dagger: BattleAttack = {
    id: 'd',
    name: 'Dagger',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d4',
    damageType: 'piercing',
    traits: ['thrown'],
    range: '20/60',
};

const hero = placed('a', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } });

const at = (x: number) =>
    isThrownAtRange(
        hero,
        dagger,
        placed('t', { at: { x, y: 0 } }),
        { map: testMap(), rules: DEFAULT_RULES, reach: undefined }
    );

describe('isThrownAtRange', () => {
    it('a thrown melee weapon is a shot only beyond the reach', () => {
        expect(at(5)).toBe(true);
        expect(at(1)).toBe(false);
    });
});

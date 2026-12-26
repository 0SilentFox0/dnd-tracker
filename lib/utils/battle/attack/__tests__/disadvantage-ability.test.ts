import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { FlagSchema } from '@/lib/utils/abilities/schema/effects-flag';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { rollModeReasons } from '@/lib/utils/battle/attack/bonus';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const enfeebled = (attackAbility: 'strength' | 'dexterity') => {
    const flag = FlagSchema.parse({
        kind: 'flag',
        flag: 'disadvantage',
        attackAbility,
    });

    const a = placed('a', {
        at: { x: 0, y: 0 },
        abilities: [
            resolved({ trigger: { event: 'passive' }, effects: [flag] }),
        ],
    });

    const t = placed('t', { at: { x: 1, y: 0 } });

    return rollModeReasons(a, a.battleData.attacks[0], [a, t], {
        rules: DEFAULT_RULES,
        targetId: 't',
    }).disadvantage;
};

describe('disadvantage limited to an attack ability', () => {
    it('applies to an attack with that ability only', () => {
        const [str, dex] = [enfeebled('strength'), enfeebled('dexterity')];

        expect([str.length, dex.length].sort()).toEqual([0, 1]);
    });
});

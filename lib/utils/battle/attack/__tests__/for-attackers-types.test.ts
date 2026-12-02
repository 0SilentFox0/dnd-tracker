import { describe, expect, it } from 'vitest';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { rollModeReasons } from '@/lib/utils/battle/attack/bonus';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const ward = (vsCreatureTypes?: string[]) =>
    resolved({
        name: 'Ward',
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'flag',
                flag: 'disadvantageForAttackers',
                ...(vsCreatureTypes && { vsCreatureTypes }),
            } as never,
        ],
    });

const attacker = (creatureType?: string): BattleParticipant => {
    const a = placed('a', { at: { x: 0, y: 0 } });

    return { ...a, abilities: { ...a.abilities, creatureType } };
};

const disadvantage = (a: BattleParticipant, vs?: string[]) => {
    const t = placed('t', { at: { x: 1, y: 0 }, abilities: [ward(vs)] });

    return rollModeReasons(a, a.battleData.attacks[0], [a, t], {
        rules: DEFAULT_RULES,
        targetId: 't',
    }).disadvantage;
};

describe('disadvantageForAttackers vsCreatureTypes', () => {
    it('applies to a listed creature type', () => {
        expect(disadvantage(attacker('fiend'), ['fiend', 'Undead'])).toHaveLength(
            1
        );
    });

    it('does not apply to another type or to an attacker without a type', () => {
        expect(disadvantage(attacker('humanoid'), ['fiend', 'undead'])).toEqual(
            []
        );
        expect(disadvantage(attacker(undefined), ['fiend'])).toEqual([]);
    });

    it('applies to everyone without vsCreatureTypes', () => {
        expect(disadvantage(attacker('humanoid'))).toHaveLength(1);
        expect(disadvantage(attacker(undefined))).toHaveLength(1);
    });
});

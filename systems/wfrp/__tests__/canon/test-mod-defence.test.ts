import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import { attackOf, slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { resolveWfrpAttack } from '@/systems/wfrp/rules/combat/resolve-attack';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const rules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const unit = (id: string, effects: object[] = []): BattleParticipant => {
    const p = makeParticipant({ id, hp: 20, maxHp: 20 });

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            side: id === 'a' ? ParticipantSide.ALLY : ParticipantSide.ENEMY,
        },
        battleData: {
            ...p.battleData,
            position: { x: id === 'a' ? 0 : 1, y: 0 },
            resolvedAbilities: effects.map((e, i) =>
                resolved({
                    id: `m${i}`,
                    trigger: { event: 'passive' },
                    effects: [e],
                } as never)
            ),
        },
        abilities: { ...p.abilities, system: slotOf() },
    };
};

const sword = {
    id: 'w',
    name: 'w',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '',
    damageType: 'physical',
    system: ATTACK_SLOT.write({ qualities: [], flaws: [] }),
} as unknown as BattleAttack;

const run = (target: BattleParticipant) => {
    const a = unit('a');

    const ctx: ResolveAttackCtx = {
        attacker: a,
        target,
        attack: sword,
        participants: [a, target],
        rules,
        rng: () => 0.5,
        map: { cols: 100, rows: 5, background: null, opacity: 0.3 },
        system: FORTUNE_INPUT.write({ kind: 'none' }),
    };

    return attackOf(resolveWfrpAttack(ctx).attackRoll);
};

describe('wfrpTestMod on defence', () => {
    it('a dodge bonus picks dodge and raises the defender SL', () => {
        const plain = run(unit('t'));

        const dodging = run(
            unit('t', [{ kind: 'wfrpTestMod', test: 'dodge', sl: 3 }])
        );

        expect(dodging?.defender?.kind).toBe('dodge');
        expect(dodging!.defender!.sl).toBeGreaterThanOrEqual(
            plain!.defender!.sl
        );
        expect(dodging!.sl).toBeLessThanOrEqual(plain!.sl);
    });

    it('without mods the roll is unchanged between runs', () => {
        expect(run(unit('t'))).toEqual(run(unit('t')));
    });

    it('a mod for another skill changes nothing', () => {
        expect(
            run(unit('t', [{ kind: 'wfrpTestMod', test: 'lore', sl: 3 }]))
        ).toEqual(run(unit('t')));
    });
});

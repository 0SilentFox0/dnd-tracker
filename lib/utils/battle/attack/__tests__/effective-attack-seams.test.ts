import { describe, expect, it } from 'vitest';

import { SWORD, swordUnit } from './helpers';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import { resolveServerAttack } from '@/lib/utils/battle/attack/server-attack';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { weaponPreview } from '@/lib/utils/battle/view/dock/hero';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant, WeaponOverrideState } from '@/types/battle';

const bearer = (
    weaponOverride: WeaponOverrideState,
    consumeOn?: 'ownAttack'
): BattleParticipant => {
    const p = swordUnit('d', ParticipantSide.ENEMY);

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [makeEffect('wo', { weaponOverride, consumeOn })],
        },
    };
};

const strike = (attacker: BattleParticipant) => {
    const rng = seq(0.85);

    const flow: ActionFlow = {
        ps: [swordUnit('a', ParticipantSide.ALLY), attacker],
        messages: [],
        summons: [],
        ctx: { round: 1, rng, rules: DEFAULT_RULES },
    };

    resolveServerAttack({
        flow,
        attackerId: 'd',
        targetId: 'a',
        attack: SWORD,
        currentRound: 1,
        battleId: 'b1',
        rng,
        label: 'opportunity',
    });

    return {
        hp: flow.ps.find((p) => p.basicInfo.id === 'a')?.combatStats.currentHp,
        left: flow.ps.find((p) => p.basicInfo.id === 'd')?.battleData
            .activeEffects.length,
    };
};

describe('effectiveAttack seams', () => {
    it('is idempotent', () => {
        const p = bearer({
            appliesTo: 'melee',
            attackBonus: 1,
            damageBonus: 2,
        });

        const once = effectiveAttack(p, SWORD);

        expect(effectiveAttack(p, once)).toBe(once);
        expect(once.attackBonus).toBe(SWORD.attackBonus + 1);
        expect(once.damageBonus).toBe(2);
    });

    it('client dice slots follow the effective attack (Shillelagh d8, True Strike extra)', () => {
        const shillelagh = bearer({ appliesTo: 'melee', die: '1d8' });

        expect(damageDiceSlots(shillelagh, SWORD, DEFAULT_RULES)).not.toContain(
            8
        );
        expect(
            damageDiceSlots(
                shillelagh,
                effectiveAttack(shillelagh, SWORD),
                DEFAULT_RULES
            )
        ).toEqual([8]);

        const truth = bearer({ appliesTo: 'melee', extraDice: '1d6' });

        expect(
            damageDiceSlots(truth, effectiveAttack(truth, SWORD), DEFAULT_RULES)
        ).toEqual([6, 6]);
    });

    it('the preview does not apply the override twice', () => {
        const p = bearer({ appliesTo: 'melee', attackBonus: 1 });

        const fromBase = weaponPreview(p, SWORD, DEFAULT_RULES, [p]);

        const fromEffective = weaponPreview(
            p,
            effectiveAttack(p, SWORD),
            DEFAULT_RULES,
            [p]
        );

        expect(fromEffective.toHit).toBe(fromBase.toHit);
        expect(fromEffective.formula).toBe(fromBase.formula);
    });

    it('an off-turn strike (opportunity, readied, legendary, counter) gets the override and spends it', () => {
        const plain = strike(swordUnit('d', ParticipantSide.ENEMY));

        const boosted = strike(
            bearer({ appliesTo: 'melee', damageBonus: 20 }, 'ownAttack')
        );

        expect(boosted.hp ?? 0).toBeLessThan(plain.hp ?? 0);
        expect(boosted.left).toBe(0);
    });
});

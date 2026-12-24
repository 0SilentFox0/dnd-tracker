import { describe, expect, it } from 'vitest';

import { bareD20Rules } from '@/lib/__tests__/helpers/dnd5e-modules';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AttackPhaseInput } from '@/lib/utils/battle/attack-phase/phase-types';
import {
    findAttack,
    requestedAttack,
} from '@/lib/utils/battle/attack-phase/request';
import { runAttackPhase } from '@/lib/utils/battle/attack-phase/run-attack-phase';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { OFFHAND_ERRORS } from '@/systems/offhand/constants/errors';
import { OFFHAND } from '@/systems/offhand/rules/ext-codec';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const main: BattleAttack = {
    id: 'm',
    name: 'Кинджал',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d4',
    damageType: 'piercing',
    traits: ['light'],
};

const off: BattleAttack = {
    id: 'm:off',
    name: 'Кинджал (друга рука)',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d4',
    damageType: 'piercing',
    traits: ['light'],
    hand: 'off',
};

interface Opts {
    fiveE?: boolean;
    attacks?: BattleAttack[];
    light?: boolean;
    bonusUsed?: boolean;
}

const hero = (o: Opts = {}): BattleParticipant => {
    const p = makeParticipant({ id: 'a' });

    return OFFHAND.with(
        {
            ...p,
            abilities: {
                ...p.abilities,
                ...(o.fiveE === false ? {} : { damageModel: '5e' as const }),
            },
            actionFlags: {
                ...p.actionFlags,
                hasUsedBonusAction: o.bonusUsed ?? false,
            },
            battleData: {
                ...p.battleData,
                attacks: o.attacks ?? [main, off],
                attacksLeft: 1,
            },
        },
        o.light === false ? {} : { attackedWithLight: true }
    );
};

const foe = makeParticipant({
    id: 'f',
    side: ParticipantSide.ENEMY,
    hp: 50,
    maxHp: 50,
});

const run = (
    h: BattleParticipant,
    data: Partial<AttackPhaseInput['data']> = {},
    rules = DEFAULT_RULES
) =>
    runAttackPhase({
        rules,
        battle: {
            initiativeOrder: [
                {
                    ...h,
                    actionFlags: { ...h.actionFlags, hasUsedAction: true },
                },
                foe,
            ],
            currentRound: 1,
            currentTurnIndex: 0,
        },
        data: {
            attackerId: 'a',
            targetId: 'f',
            attackId: 'm:off',
            secondary: true,
            d20Roll: 15,
            damageRolls: [3],
            ...data,
        },
        battleId: 'b',
        userId: 'u',
        isDM: true,
        rng: seq(0.5),
    });

const message = (fn: () => unknown) => {
    try {
        fn();
    } catch (e) {
        return (e as Error).message;
    }
};

describe('off-hand attack', () => {
    it('success spends the bonus action, leaves action and attacksLeft', () => {
        const self = run(hero()).finalInitiativeOrder.find(
            (p) => p.basicInfo.id === 'a'
        ) as BattleParticipant;

        expect(self.actionFlags.hasUsedBonusAction).toBe(true);
        expect(self.actionFlags.hasUsedAction).toBe(true);
        expect(self.battleData.attacksLeft).toBe(1);
    });

    it('non-5e hero is rejected', () => {
        expect(message(() => run(hero({ fiveE: false })))).toBe(
            API_ERRORS.OFF_HAND_NOT_ALLOWED
        );
    });

    it('no off-hand weapon', () => {
        expect(message(() => run(hero({ attacks: [main] })))).toBe(
            API_ERRORS.NO_OFF_HAND_WEAPON
        );
    });

    it('bonus action already used', () => {
        expect(message(() => run(hero({ bonusUsed: true })))).toBe(
            API_ERRORS.BONUS_ACTION_USED
        );
    });

    it('needs a prior light melee attack', () => {
        expect(message(() => run(hero({ light: false })))).toBe(
            API_ERRORS.OFF_HAND_NEEDS_ATTACK
        );
    });

    it('two-handed off-hand weapon', () => {
        expect(
            message(() =>
                run(
                    hero({
                        attacks: [
                            main,
                            { ...off, traits: ['light', 'twoHanded'] },
                        ],
                    })
                )
            )
        ).toBe(OFFHAND_ERRORS.TWO_HANDED);
    });

    it('non-light off-hand weapon', () => {
        expect(
            message(() =>
                run(hero({ attacks: [main, { ...off, traits: [] }] }))
            )
        ).toBe(OFFHAND_ERRORS.NOT_LIGHT);
    });

    it('off attack without the second-attack request is rejected', () => {
        expect(message(() => run(hero(), { secondary: false }))).toBe(
            API_ERRORS.OFF_HAND_NEEDS_ATTACK
        );
    });

    it('multi-target strike spends the bonus once', () => {
        const self = run(hero(), {
            targetIds: ['f', 'f'],
        }).finalInitiativeOrder.find(
            (p) => p.basicInfo.id === 'a'
        ) as BattleParticipant;

        expect(self.actionFlags.hasUsedBonusAction).toBe(true);
    });

    it('ranged off-hand weapon is rejected', () => {
        expect(
            message(() =>
                run(
                    hero({
                        attacks: [main, { ...off, type: AttackType.RANGED }],
                    })
                )
            )
        ).toBe(OFFHAND_ERRORS.NOT_MELEE);
    });

    it('without the module the request is rejected, whatever the hero holds', () => {
        expect(message(() => run(hero(), {}, bareD20Rules()))).toBe(
            API_ERRORS.OFF_HAND_NOT_ALLOWED
        );
    });

    it('the off-hand attack is found only when requested', () => {
        const h = hero({ attacks: [off, main] });

        const second = (attackId?: string, rules = DEFAULT_RULES) =>
            requestedAttack(h, { attackId, secondary: true }, rules);

        expect(findAttack(h, undefined)).toBe(main);
        expect(requestedAttack(h, {}, DEFAULT_RULES)).toBe(main);
        expect(second()).toBe(off);
        expect(second('m')).toBe(off);
        expect(second(undefined, bareD20Rules())).toBeUndefined();
    });
});

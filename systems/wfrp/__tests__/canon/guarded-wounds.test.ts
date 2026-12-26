import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import type { OpposedResult } from '@/systems/wfrp/rules/combat/opposed';
import { resolveWfrpAttack } from '@/systems/wfrp/rules/combat/resolve-attack';
import {
    attackWith,
    canonRules,
    ctxOf,
    unit,
} from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { withRiposte } from '@/systems/wfrp/rules/combat/resolve-attack/steps/riposte';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const guarded = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [
            makeEffect('ge', {
                abilityKey: 'guard',
                source: { participantId: 'g', name: 'g' },
                effects: [{ type: 'guard', value: 50 }],
            }),
        ],
    },
});

const lost = (
    update: ((p: BattleParticipant) => BattleParticipant) | undefined,
    p: BattleParticipant
) => p.combatStats.currentHp - (update?.(p) ?? p).combatStats.currentHp;

const whole = (
    r: ResolvedAttack,
    attacker: BattleParticipant,
    guardian: BattleParticipant
) => {
    expect(r.guardianUpdate?.id).toBe('g');

    const own = lost(r.attackerUpdate, attacker);

    const share = lost(r.guardianUpdate?.apply, guardian);

    expect(share).toBeGreaterThan(0);

    return { own, share };
};

describe("a guarded attacker's own wounds are shared, not dropped", () => {
    it('by a riposte', () => {
        const attacker = guarded(unit('a'));

        const guardian = unit('g');

        const target = {
            ...unit('t', ParticipantSide.ENEMY, 1),
        };

        target.battleData = {
            ...target.battleData,
            resolvedAbilities: [
                trait([{ kind: 'wfrpTalent', talent: 'riposte' }], {
                    key: 'tal',
                }),
            ],
        };

        const s = buildAttackSetup(
            ctxOf({
                attacker,
                target,
                participants: [attacker, target, guardian],
                rng: () => 0.5,
            })
        );

        const parry = {
            attackerWon: false,
            netSl: -3,
            defender: {
                kind: 'parry',
                outcome: 'success',
                rawRoll: 30,
                roll: 30,
                sl: 3,
            },
        } as unknown as OpposedResult;

        const r = withRiposte(
            s,
            { isHit: false, lines: [], attackRoll: {} } as never,
            parry,
            { ...attackWith(), damageBonus: 8 } as BattleAttack,
            false
        );

        const { own, share } = whole(r, attacker, guardian);

        expect(own + share).toBeGreaterThan(1);
        expect(own - share).toBeGreaterThanOrEqual(0);
        expect(own - share).toBeLessThanOrEqual(1);
    });

    it('by a misfire', () => {
        const gunner = unit('a');

        const attacker = guarded({
            ...gunner,
            abilities: {
                ...gunner.abilities,
                system: slotOf(
                    {
                        ...DEFAULT_CHARACTERISTICS,
                        base: { ...DEFAULT_CHARACTERISTICS.base, bs: 30 },
                        skillAdvances: { 'ranged:blackpowder': 1 },
                    },
                    { tb: 3 }
                ),
            },
        });

        const guardian = unit('g');

        const target = unit('t', ParticipantSide.ENEMY, 1);

        const rolls = [0.945, 0.1, 0.3];

        const r = resolveWfrpAttack({
            attacker,
            target,
            attack: {
                ...attackWith(AttackType.RANGED, {
                    qualities: [],
                    flaws: [],
                    group: 'blackpowder',
                }),
                damageBonus: 12,
            } as BattleAttack,
            participants: [attacker, target, guardian],
            rules: canonRules,
            rng: () => rolls.shift() ?? 0.5,
            manualRoll: 99,
        });

        const { own, share } = whole(r, attacker, guardian);

        expect(own - share).toBeGreaterThanOrEqual(0);
        expect(own - share).toBeLessThanOrEqual(1);
    });
});

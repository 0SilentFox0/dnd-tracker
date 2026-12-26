import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    attackReachError,
    meleeReachCells,
    rangeBands,
    rangeDisadvantageReasons,
} from '@/lib/utils/battle/grid/reach/attack-reach';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 80,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const mk = (
    id: string,
    side: string,
    x: number,
    fiveE = false
): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id,
            side: side as BattleParticipant['basicInfo']['side'],
        },
        abilities: {
            ...p.abilities,
            ...(fiveE && { damageModel: '5e' as const }),
        },
        battleData: { ...p.battleData, position: { x, y: 0 } },
    };
};

const glaive = {
    id: 'g',
    name: 'Глефа',
    type: AttackType.MELEE,
    damageDice: '1d10',
    traits: ['reach', 'twoHanded'],
} as BattleAttack;

const dagger = {
    id: 'd',
    name: 'Кинджал',
    type: AttackType.MELEE,
    range: '20/60',
    traits: ['thrown', 'finesse'],
} as BattleAttack;

const bow = {
    id: 'b',
    name: 'Лук',
    type: AttackType.RANGED,
    range: '80/320',
} as BattleAttack;

const fiveE = mk('a', ParticipantSide.ALLY, 0, true);

const homm = mk('a', ParticipantSide.ALLY, 0);

const target = (x: number) => mk('t', ParticipantSide.ENEMY, x);

const enemyAt = (x: number) => mk('e', ParticipantSide.ENEMY, x);

describe('досяжність і дальність 5e', () => {
    it('reach weapon hits at 2 cells in 5e only', () => {
        expect(meleeReachCells(fiveE, glaive, DEFAULT_RULES)).toBe(2);
        expect(meleeReachCells(homm, glaive, DEFAULT_RULES)).toBe(1);
        expect(
            attackReachError(
                map,
                [fiveE, target(2)],
                fiveE,
                glaive,
                [target(2)],
                DEFAULT_RULES
            )
        ).toBeNull();
        expect(
            attackReachError(
                map,
                [fiveE, target(3)],
                fiveE,
                glaive,
                [target(3)],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.targetNotNear));
        expect(
            attackReachError(
                map,
                [homm, target(2)],
                homm,
                glaive,
                [target(2)],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.targetNotNear));
    });

    it('ranged with adjacent enemy: 5e disadvantage, HOMM rejected', () => {
        const ps = [fiveE, enemyAt(1), target(5)];

        expect(
            attackReachError(map, ps, fiveE, bow, [target(5)], DEFAULT_RULES)
        ).toBeNull();
        expect(
            rangeDisadvantageReasons(
                map,
                ps,
                fiveE,
                bow,
                target(5),
                DEFAULT_RULES
            )
        ).toContainEqual(textRef('battleLog.rollMode.enemyNear'));
        expect(
            attackReachError(
                map,
                [homm, enemyAt(1), target(5)],
                homm,
                bow,
                [target(5)],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.enemyNearNoShoot));
        expect(
            rangeDisadvantageReasons(
                map,
                [homm, enemyAt(1), target(5)],
                homm,
                bow,
                target(5),
                DEFAULT_RULES
            )
        ).toEqual([]);
    });

    it('an incapacitated or fallen adjacent enemy does not impose ranged disadvantage', () => {
        const base = enemyAt(1);

        const stunned = {
            ...base,
            battleData: {
                ...base.battleData,
                activeEffects: [
                    {
                        id: 'st',
                        name: 'Stunned',
                        type: 'debuff' as const,
                        duration: 2,
                        appliedAt: { round: 1, timestamp: new Date(0) },
                        effects: [{ type: 'skip_action', value: 1 }],
                    },
                ],
            },
        } as BattleParticipant;

        const reasons = (e: BattleParticipant) =>
            rangeDisadvantageReasons(
                map,
                [fiveE, e, target(5)],
                fiveE,
                bow,
                target(5),
                DEFAULT_RULES
            );

        expect(reasons(base)).toContainEqual(
            textRef('battleLog.rollMode.enemyNear')
        );
        expect(reasons(stunned)).not.toContainEqual(
            textRef('battleLog.rollMode.enemyNear')
        );
    });

    it('80/320: beyond normal is disadvantage, beyond long is rejected', () => {
        expect(rangeBands('80/320', DEFAULT_RULES)).toEqual({
            normal: 16,
            long: 64,
        });
        expect(rangeBands('30', DEFAULT_RULES)).toEqual({ normal: 6, long: 6 });
        expect(
            rangeDisadvantageReasons(
                map,
                [fiveE, target(20)],
                fiveE,
                bow,
                target(20),
                DEFAULT_RULES
            )
        ).toContainEqual(textRef('battleLog.rollMode.farRange'));
        expect(
            rangeDisadvantageReasons(
                map,
                [fiveE, target(10)],
                fiveE,
                bow,
                target(10),
                DEFAULT_RULES
            )
        ).toEqual([]);
        expect(
            attackReachError(
                map,
                [fiveE, target(70)],
                fiveE,
                bow,
                [target(70)],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.targetOutOfAttackRange));
    });

    it('thrown melee weapon: melee in reach, ranged beyond without adjacent-enemy penalty', () => {
        const ps = [fiveE, enemyAt(1), target(3)];

        expect(
            attackReachError(map, ps, fiveE, dagger, [target(3)], DEFAULT_RULES)
        ).toBeNull();
        expect(
            rangeDisadvantageReasons(
                map,
                ps,
                fiveE,
                dagger,
                target(3),
                DEFAULT_RULES
            )
        ).toEqual([]);
        expect(
            rangeDisadvantageReasons(
                map,
                [fiveE, target(6)],
                fiveE,
                dagger,
                target(6),
                DEFAULT_RULES
            )
        ).toEqual([textRef('battleLog.rollMode.farRange')]);
        expect(
            rangeDisadvantageReasons(
                map,
                [fiveE, target(1)],
                fiveE,
                dagger,
                target(1),
                DEFAULT_RULES
            )
        ).toEqual([]);
        expect(
            attackReachError(
                map,
                [fiveE, target(13)],
                fiveE,
                dagger,
                [target(13)],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.targetOutOfAttackRange));
        expect(
            attackReachError(
                map,
                [homm, target(6)],
                homm,
                dagger,
                [target(6)],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.targetNotNear));
    });
});

import { describe, expect, it } from 'vitest';

import {
    attackRangeCells,
    attackReachError,
    enemiesInReach,
    pickAttack,
} from '../attack-reach';

import {
    AttackType,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 30,
    rows: 10,
    background: null,
    opacity: 0.3,
};

function at(
    id: string,
    position: GridPoint | undefined,
    side: string,
    dead = false
): BattleParticipant {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id,
            side: side as BattleParticipant['basicInfo']['side'],
        },
        combatStats: {
            ...p.combatStats,
            ...(dead && { status: CombatStatus.DEAD, currentHp: 0 }),
        },
        battleData: { ...p.battleData, ...(position && { position }) },
    };
}

const sword = { id: 's', name: 'Меч', type: AttackType.MELEE } as BattleAttack;

const bow = {
    id: 'b',
    name: 'Лук',
    type: AttackType.RANGED,
    range: '80/320 фт',
} as BattleAttack;

const sling = {
    id: 'sl',
    name: 'Праща',
    type: AttackType.RANGED,
    range: '30 фт',
} as BattleAttack;

describe('дальність атаки', () => {
    it('береться останнє число у футах', () => {
        expect(attackRangeCells('80/320 фт', DEFAULT_RULES)).toBe(64);
        expect(attackRangeCells('5 ft', DEFAULT_RULES)).toBe(1);
        expect(attackRangeCells(undefined, DEFAULT_RULES)).toBeNull();
        expect(attackRangeCells('дальня', DEFAULT_RULES)).toBeNull();
    });
});

describe('правила атак на карті', () => {
    const hero = at('h', { x: 5, y: 5 }, ParticipantSide.ALLY);

    it('ближня атака — лише по сусідній цілі', () => {
        const near = at('e1', { x: 6, y: 6 }, ParticipantSide.ENEMY);

        const far = at('e2', { x: 8, y: 5 }, ParticipantSide.ENEMY);

        expect(
            attackReachError(
                map,
                [hero, near, far],
                hero,
                sword,
                [near],
                DEFAULT_RULES
            )
        ).toBeNull();
        expect(
            attackReachError(
                map,
                [hero, near, far],
                hero,
                sword,
                [far],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.targetNotNear));
    });

    it('стрілок не стріляє, коли поруч живий ворог; мертвий не заважає', () => {
        const adj = at('e1', { x: 5, y: 6 }, ParticipantSide.ENEMY);

        const target = at('e2', { x: 15, y: 5 }, ParticipantSide.ENEMY);

        expect(
            attackReachError(
                map,
                [hero, adj, target],
                hero,
                bow,
                [target],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.enemyNearNoShoot));

        const corpse = at('e1', { x: 5, y: 6 }, ParticipantSide.ENEMY, true);

        expect(
            attackReachError(
                map,
                [hero, corpse, target],
                hero,
                bow,
                [target],
                DEFAULT_RULES
            )
        ).toBeNull();
    });

    it('непритомний ворог поруч не заважає стріляти', () => {
        const adj = {
            ...at('e1', { x: 5, y: 6 }, ParticipantSide.ENEMY),
            combatStats: {
                ...createMockParticipant().combatStats,
                status: CombatStatus.UNCONSCIOUS,
                currentHp: 0,
            },
        };

        const target = at('e2', { x: 15, y: 5 }, ParticipantSide.ENEMY);

        expect(
            attackReachError(
                map,
                [hero, adj, target],
                hero,
                bow,
                [target],
                DEFAULT_RULES
            )
        ).toBeNull();
    });

    it('AoE-атака підлягає звичайному правилу reach', () => {
        const far = at('e2', { x: 25, y: 5 }, ParticipantSide.ENEMY);

        const near = at('e3', { x: 6, y: 5 }, ParticipantSide.ENEMY);

        const breath = {
            id: 'br',
            name: 'Подих',
            type: AttackType.MELEE,
            targetType: 'aoe',
        } as BattleAttack;

        expect(
            attackReachError(
                map,
                [hero, far],
                hero,
                breath,
                [far],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.targetNotNear));
        expect(
            attackReachError(
                map,
                [hero, near],
                hero,
                breath,
                [near],
                DEFAULT_RULES
            )
        ).toBeNull();
    });

    it('enemiesInReach: melee — лише сусіди, ranged — у дальності, без карти — усі', () => {
        const near = at('e1', { x: 6, y: 5 }, ParticipantSide.ENEMY);

        const mid = at('e2', { x: 9, y: 5 }, ParticipantSide.ENEMY);

        const far = at('e3', { x: 25, y: 5 }, ParticipantSide.ENEMY);

        const dead = at('e4', { x: 5, y: 6 }, ParticipantSide.ENEMY, true);

        const all = [hero, near, mid, far, dead];

        expect(
            enemiesInReach(map, all, hero, sword, DEFAULT_RULES).map(
                (p) => p.basicInfo.id
            )
        ).toEqual(['e1']);
        expect(
            enemiesInReach(
                map,
                [hero, mid, far],
                hero,
                sling,
                DEFAULT_RULES
            ).map((p) => p.basicInfo.id)
        ).toEqual(['e2']);
        expect(
            enemiesInReach(null, all, hero, sword, DEFAULT_RULES).map(
                (p) => p.basicInfo.id
            )
        ).toEqual(['e1', 'e2', 'e3']);
    });

    it('ціль поза дальністю', () => {
        const target = at('e2', { x: 15, y: 5 }, ParticipantSide.ENEMY);

        expect(
            attackReachError(
                map,
                [hero, target],
                hero,
                sling,
                [target],
                DEFAULT_RULES
            )
        ).toEqual(textRef(REJECT.targetOutOfAttackRange));
    });

    it('без карти або без позицій — правил немає', () => {
        const far = at('e2', { x: 20, y: 5 }, ParticipantSide.ENEMY);

        expect(
            attackReachError(
                null,
                [hero, far],
                hero,
                sword,
                [far],
                DEFAULT_RULES
            )
        ).toBeNull();

        const loose = at('e3', undefined, ParticipantSide.ENEMY);

        expect(
            attackReachError(
                map,
                [hero, loose],
                hero,
                sword,
                [loose],
                DEFAULT_RULES
            )
        ).toBeNull();
    });
});

describe('pickAttack: спершу ближня', () => {
    const hero = at('h', { x: 5, y: 5 }, ParticipantSide.ALLY);

    const adjacent = at('e1', { x: 6, y: 5 }, ParticipantSide.ENEMY);

    const distant = at('e2', { x: 15, y: 5 }, ParticipantSide.ENEMY);

    it('лук першим у списку, ворог поруч — ближня', () => {
        expect(
            pickAttack(
                map,
                [hero, adjacent],
                hero,
                [bow, sword],
                adjacent,
                DEFAULT_RULES
            )
        ).toEqual({ attack: sword, error: null });
    });

    it('далекий ворог, ніхто не поруч — дальня', () => {
        expect(
            pickAttack(
                map,
                [hero, distant],
                hero,
                [sword, bow],
                distant,
                DEFAULT_RULES
            ).attack
        ).toBe(bow);
    });

    it('без карти — перша ближня, без ближньої — перша', () => {
        expect(
            pickAttack(
                null,
                [hero, distant],
                hero,
                [bow, sword],
                distant,
                DEFAULT_RULES
            ).attack
        ).toBe(sword);
        expect(
            pickAttack(
                null,
                [hero, distant],
                hero,
                [sling, bow],
                distant,
                DEFAULT_RULES
            ).attack
        ).toBe(sling);
    });

    it('без позиції атакувальника — перша ближня', () => {
        const loose = at('h2', undefined, ParticipantSide.ALLY);

        expect(
            pickAttack(
                map,
                [loose, distant],
                loose,
                [bow, sword],
                distant,
                DEFAULT_RULES
            ).attack
        ).toBe(sword);
    });

    it('ніщо не дістає — помилка', () => {
        expect(
            pickAttack(
                map,
                [hero, distant],
                hero,
                [sword],
                distant,
                DEFAULT_RULES
            )
        ).toEqual({ attack: null, error: textRef(REJECT.targetNotNear) });
    });

    it('далека ціль, ніщо не дістає — причина дальньої зброї, а не «підійдіть»', () => {
        const close = at('e3', { x: 5, y: 6 }, ParticipantSide.ENEMY);

        expect(
            pickAttack(
                map,
                [hero, close, distant],
                hero,
                [sword, bow],
                distant,
                DEFAULT_RULES
            ).error
        ).toEqual(textRef(REJECT.enemyNearNoShoot));
        expect(
            pickAttack(
                map,
                [hero, distant],
                hero,
                [sword, sling],
                distant,
                DEFAULT_RULES
            ).error
        ).toEqual(textRef(REJECT.targetOutOfAttackRange));
    });

    it('ціль поруч, ніщо не дістає — помилка першої зброї', () => {
        expect(
            pickAttack(
                map,
                [hero, adjacent],
                hero,
                [bow],
                adjacent,
                DEFAULT_RULES
            ).error
        ).toEqual(textRef(REJECT.enemyNearNoShoot));
    });
});

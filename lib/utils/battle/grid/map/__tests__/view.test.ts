import { describe, expect, it } from 'vitest';

import {
    AttackType,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    moveMarks,
    moveReach,
    moveSteps,
    targetMarks,
} from '@/lib/utils/battle/grid/map/view';
import { moveBudget } from '@/lib/utils/battle/grid/movement/movement-budget';
import { pathTo, searchPaths } from '@/lib/utils/battle/grid/movement/path';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
};

function at(id: string, position: GridPoint, side: string): BattleParticipant {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id,
            side: side as BattleParticipant['basicInfo']['side'],
        },
        combatStats: { ...p.combatStats, speed: 10 },
        battleData: { ...p.battleData, position },
    };
}

const sword = { id: 's', name: 'Меч', type: AttackType.MELEE } as BattleAttack;

describe('підсвітка карти', () => {
    it('рух — клітинки в межах залишку руху', () => {
        const hero = at('h', { x: 0, y: 0 }, ParticipantSide.ALLY);

        const marks = moveMarks(map, [hero], hero, { rules: DEFAULT_RULES });

        expect(marks.get('2:0')).toBe(2);
        expect(marks.get('1:1')).toBeCloseTo(Math.SQRT2, 5);
        expect(marks.has('2:2')).toBe(false);
        expect(marks.has('3:0')).toBe(false);
    });

    it('moveReach returns the search used for the costs, no recompute needed', () => {
        const hero = at('h', { x: 0, y: 0 }, ParticipantSide.ALLY);

        const opts = { rules: DEFAULT_RULES };

        const { search, steps } = moveReach(map, [hero], hero, opts);

        const budget = moveBudget(
            { map, dmUserId: null, rules: DEFAULT_RULES },
            hero
        );

        expect(search.cost).toEqual(
            searchPaths(map, [hero], hero, budget, { rules: DEFAULT_RULES })
                .cost
        );
        expect(search.cost).toEqual(moveMarks(map, [hero], hero, opts));
        expect(steps).toEqual(moveSteps(map, [hero], hero, opts));
        expect(search.parent.get('2:0')).toBeDefined();
        expect(
            pathTo(map, [hero], hero, { x: 2, y: 0 }, budget)
        ).not.toBeNull();
    });

    it('цілі — сусід доступний, далекий ворог ні, союзник не підсвічується', () => {
        const hero = at('h', { x: 0, y: 0 }, ParticipantSide.ALLY);

        const near = at('e1', { x: 1, y: 0 }, ParticipantSide.ENEMY);

        const far = at('e2', { x: 5, y: 0 }, ParticipantSide.ENEMY);

        const ally = at('a', { x: 0, y: 1 }, ParticipantSide.ALLY);

        const marks = targetMarks(
            map,
            [hero, near, far, ally],
            hero,
            [sword],
            DEFAULT_RULES
        );

        expect(marks.get('1:0')).toBe('target');
        expect(marks.get('5:0')).toBe('invalid-target');
        expect(marks.has('0:1')).toBe(false);
    });

    it('ціль досяжна, якщо дістає будь-яка атака', () => {
        const bow = {
            id: 'b',
            name: 'Лук',
            type: AttackType.RANGED,
            range: '60 ft',
        } as BattleAttack;

        const hero = at('h', { x: 0, y: 0 }, ParticipantSide.ALLY);

        const far = at('e2', { x: 5, y: 0 }, ParticipantSide.ENEMY);

        expect(
            targetMarks(map, [hero, far], hero, [sword], DEFAULT_RULES).get(
                '5:0'
            )
        ).toBe('invalid-target');
        expect(
            targetMarks(
                map,
                [hero, far],
                hero,
                [sword, bow],
                DEFAULT_RULES
            ).get('5:0')
        ).toBe('target');
    });

    it('можна позначити ціллю героя, що вмирає і не може дати відсіч', () => {
        const hero = at('h', { x: 0, y: 0 }, ParticipantSide.ALLY);

        const dying = at('e', { x: 1, y: 0 }, ParticipantSide.ENEMY);

        dying.combatStats = {
            ...dying.combatStats,
            status: CombatStatus.UNCONSCIOUS,
        };
        dying.battleData = { ...dying.battleData, dying: true };

        const marks = targetMarks(
            map,
            [hero, dying],
            hero,
            [sword],
            DEFAULT_RULES
        );

        expect(marks.get('1:0')).toBe('target');
    });
});

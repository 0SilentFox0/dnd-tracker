// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useAttackTargets } from '@/lib/hooks/battle/attack/useAttackTargets';
import { useAttackWizard } from '@/lib/hooks/battle/attack/useAttackWizard';
import { useQuickAttack } from '@/lib/hooks/battle/attack/useQuickAttack';
import { createCellStore } from '@/lib/hooks/battle/scene/map/cell-store';
import { createMapHoverSource } from '@/lib/hooks/battle/scene/map/hover';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { deriveMapScene } from '@/lib/utils/battle/interaction';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

afterEach(cleanup);

const BOW: BattleAttack = {
    id: 'bow',
    name: 'Bow',
    type: AttackType.RANGED,
    attackBonus: 5,
    damageDice: '1d8',
    damageType: 'piercing',
    range: '80/320',
};

const LAMP = {
    x: 10,
    y: 2,
    radius: 2,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
};

const TARGET = { x: 10, y: 2 };

const put = (
    p: BattleParticipant,
    position: GridPoint,
    id = p.basicInfo.id
): BattleParticipant => ({
    ...p,
    basicInfo: { ...p.basicInfo, id },
    battleData: { ...p.battleData, position, attacks: [BOW] },
});

/** An archer, a target in the light of a lamp and an enemy in the dark between them */
function shotPast(isDM: boolean, dark: boolean) {
    const map = testMap(14, 5, {
        lights: [LAMP],
        ...(dark && { ambientLight: 'darkness' as const }),
    });

    const scene = fakeScene({ isDM, map });

    const { value } = scene;

    const me = put(scene.me, { x: 2, y: 2 });

    const target = put(scene.gob, TARGET);

    const between = put(scene.gob, { x: 6, y: 2 }, 'orc');

    value.battle = {
        ...value.battle,
        initiativeOrder: [me, target, between],
    };
    value.turn = { ...value.turn, current: me };

    return { ...scene, me, map, value };
}

const mapHint = ({ me, map, value }: ReturnType<typeof shotPast>) => {
    const cell = createCellStore();

    const scene = deriveMapScene({
        map,
        rules: value.battle.rules,
        participants: value.battle.initiativeOrder,
        selectedId: null,
        actor: {
            current: me,
            viewer: value.viewer,
            canAct: true,
            isMyTurn: true,
            isDM: value.viewer.isDM,
            attackReady: true,
        },
        mode: { placing: false, placingId: null, aim: null, pick: null },
    });

    cell.set(TARGET);

    return createMapHoverSource(cell, {
        scene,
        map,
        rules: value.battle.rules,
        current: me,
        aim: null,
    }).get().trajectory;
};

const attackHints = ({ me, wrapper }: ReturnType<typeof shotPast>) => {
    const { result } = renderHook(
        () => {
            const wizard = useAttackWizard(me);

            return {
                targets: useAttackTargets(me, BOW, 'target'),
                quick: useQuickAttack(wizard, me, true),
            };
        },
        { wrapper }
    );

    act(() => result.current.quick.begin('gob', 'bow'));

    return result.current;
};

describe.each([
    ['a player on a dark map', false, true, false],
    ['a player in the light', false, false, true],
    ['the DM on a dark map', true, true, true],
])('a shot past an enemy: %s', (_name, isDM, dark, known) => {
    it('the hint on the map', () => {
        expect(mapHint(shotPast(isDM, dark))).toMatchObject({
            kind: 'ranged',
            targetId: 'gob',
        });
        expect(mapHint(shotPast(isDM, dark))?.cover).toEqual(
            known ? ['6:2'] : undefined
        );
    });

    it('the note in the attack list and the quick attack', () => {
        const { targets, quick } = attackHints(shotPast(isDM, dark));

        expect(targets.cover.has('gob')).toBe(known);
        expect(quick.view.target?.basicInfo.id).toBe('gob');
        expect(quick.view.cover).toBe(known);
    });
});

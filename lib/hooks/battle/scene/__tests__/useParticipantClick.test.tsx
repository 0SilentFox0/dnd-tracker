// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useParticipantClick } from '@/lib/hooks/battle/scene/useParticipantClick';
import { textRef } from '@/lib/i18n/translate/text-ref';
import type { MapPick } from '@/lib/utils/battle/interaction';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { BattleAttack } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
};

const bow = {
    id: 'bow',
    name: 'Лук',
    type: AttackType.RANGED,
    range: '60 ft',
    attackBonus: 4,
    damageDice: '1d6',
    damageType: 'piercing',
} as BattleAttack;

function setup(
    opts: {
        isMyTurn?: boolean;
        anyPending?: boolean;
        attackReady?: boolean;
        meleeOnlyFar?: boolean;
        mapPick?: MapPick;
    } = {}
) {
    const scene = fakeScene({ map, isMyTurn: opts.isMyTurn });

    const { value, me, gob, ally } = scene;

    me.battleData.attacks = [bow, ...me.battleData.attacks];
    me.battleData.position = { x: 0, y: 0 };
    gob.battleData.position = { x: 1, y: 0 };
    ally.battleData.position = { x: 0, y: 4 };

    if (opts.meleeOnlyFar) {
        me.battleData.attacks = me.battleData.attacks.filter(
            (a) => a.id !== 'bow'
        );
        gob.battleData.position = { x: 9, y: 4 };
    }

    const select = vi.fn();

    const requestAttack = vi.fn();

    const notify = vi.fn();

    const { result } = renderHook(() =>
        useParticipantClick({
            battle: value.battle,
            isDM: false,
            turn: value.turn,
            anyPending: opts.anyPending ?? false,
            intents: {
                attackReady: opts.attackReady ?? true,
                mapPick: opts.mapPick ?? null,
                requestAttack,
            },
            select,
            notify,
        })
    );

    return {
        click: (id: string) => act(() => result.current.clickParticipant(id)),
        open: (id: string) => act(() => result.current.openParticipant(id)),
        select,
        requestAttack,
        notify,
    };
}

describe('useParticipantClick', () => {
    it('ворог поруч у свій хід — атака ближньою зброєю, хоч лук перший', () => {
        const { click, select, requestAttack } = setup();

        click('gob');

        expect(requestAttack).toHaveBeenCalledWith({
            targetId: 'gob',
            attackId: 'rapier',
            actorId: 'me',
            round: 3,
            turnIndex: 0,
        });
        expect(select).not.toHaveBeenCalled();
    });

    it('недосяжний ворог - причина в тості та вибір для інфо-картки', () => {
        const scene = setup({ meleeOnlyFar: true });

        scene.click('gob');

        expect(scene.notify).toHaveBeenCalled();
        expect(scene.select).toHaveBeenCalledWith('gob');
        expect(scene.requestAttack).not.toHaveBeenCalled();
    });

    it('союзник — лише вибір', () => {
        const { click, select, requestAttack } = setup();

        click('ally');

        expect(select).toHaveBeenCalledWith('ally');
        expect(requestAttack).not.toHaveBeenCalled();
    });

    it('не мій хід, мутація в дорозі чи фаза без атаки — лише вибір', () => {
        for (const opts of [
            { isMyTurn: false },
            { anyPending: true },
            { attackReady: false },
        ]) {
            const { click, select, requestAttack } = setup(opts);

            click('gob');

            expect(select).toHaveBeenCalledWith('gob');
            expect(requestAttack).not.toHaveBeenCalled();
        }
    });

    it('while a spell picks its target the click picks it and does not attack', () => {
        const onPick = vi.fn();

        const mapPick = {
            casterId: 'me',
            targets: [{ id: 'gob', reachable: true }],
            selectedIds: [],
            onPick,
        };

        const { click, select, requestAttack } = setup({ mapPick });

        click('gob');
        expect(onPick).toHaveBeenCalledWith('gob');

        expect(select).not.toHaveBeenCalled();
        expect(requestAttack).not.toHaveBeenCalled();
    });

    describe.each(['click', 'open'] as const)('%s while a spell aims', (by) => {
        const aiming = (entry: Partial<MapPick['targets'][number]> = {}) => {
            const onPick = vi.fn();

            const scene = setup({
                mapPick: {
                    casterId: 'me',
                    targets: [{ id: 'gob', reachable: true, ...entry }],
                    selectedIds: [],
                    onPick,
                },
            });

            return { ...scene, onPick };
        };

        it('picks the target of the spell and opens nothing', () => {
            const scene = aiming();

            scene[by]('gob');

            expect(scene.onPick).toHaveBeenCalledWith('gob');
            expect(scene.select).not.toHaveBeenCalled();
            expect(scene.requestAttack).not.toHaveBeenCalled();
        });

        it('leaves no selection whose details would open over the dice', () => {
            for (const [id, entry] of [
                ['gob', { reachable: false }],
                ['ally', {}],
            ] as const) {
                const scene = aiming(entry);

                scene[by](id);

                expect(scene.onPick).not.toHaveBeenCalled();
                expect(scene.select).not.toHaveBeenCalled();
                expect(scene.notify).toHaveBeenCalledTimes(1);
            }
        });
    });

    it('the initiative track opens details and never attacks', () => {
        const scene = setup();

        scene.open('gob');

        expect(scene.select).toHaveBeenCalledWith('gob');
        expect(scene.requestAttack).not.toHaveBeenCalled();
    });

    it.each([
        [{ reachable: false }, 'outOfRange'],
        [{ reachable: false, filteredOut: true }, 'badSpellTarget'],
    ])('a target the spell cannot take is explained: %j', (entry, reason) => {
        const onPick = vi.fn();

        const { click, notify, requestAttack } = setup({
            mapPick: {
                casterId: 'me',
                targets: [{ id: 'gob', ...entry }],
                selectedIds: [],
                onPick,
            },
        });

        click('gob');

        expect(onPick).not.toHaveBeenCalled();
        expect(notify).toHaveBeenCalledWith(
            textRef(REJECT[reason as keyof typeof REJECT])
        );
        expect(requestAttack).not.toHaveBeenCalled();
    });
});

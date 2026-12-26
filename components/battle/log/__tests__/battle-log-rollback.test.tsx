// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { BattleLog } from '@/components/battle/log/BattleLog';
import { BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE } from '@/lib/constants/battle';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithConfirm } from '@/lib/i18n/test/render-uk';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleScene } from '@/types/api';
import type { BattleAction } from '@/types/battle/actions';

enableRealIntl();

const scene = vi.hoisted(() => ({
    battle: null as unknown,
    isDM: true,
    anyPending: false,
    rollback: vi.fn(),
}));

vi.mock('@/components/battle/log/BattleLogLoadEarlier', () => ({
    BattleLogLoadEarlier: () => null,
}));

vi.mock('@/lib/hooks/battle', () => ({
    useBattleRules: () => ({
        hpLabel: { logChange: { message: 'battleLog.details.hpChange' } },
    }),
    ...((fn) => ({
        useBattleSceneData: fn,
        useBattleSceneChrome: fn,
        useBattleSceneActions: fn,
        useBattleSceneStatus: fn,
        useBattleSceneIntents: fn,
    }))(() => ({
        battle: scene.battle,
        viewer: { userId: 'u', isDM: scene.isDM },
        log: { focus: null },
        actions: { rollback: { mutate: scene.rollback } },
        anyPending: scene.anyPending,
    })),
}));

afterEach(() => {
    cleanup();
    scene.isDM = true;
    scene.anyPending = false;
    scene.rollback.mockReset();
});

const entry = (i: number) =>
    ({
        id: `e${i}`,
        actionIndex: i,
        round: 1,
        actorName: 'Ліра',
        actorSide: 'ally',
        actionType: 'end_turn',
        targets: [],
        actionDetails: {},
        hpChanges: [],
        resultText: `#${i}`,
        isCancelled: false,
    }) as unknown as BattleAction;

const battle = (status: BattleScene['status']) =>
    ({
        status,
        initiativeOrder: [],
        rules: DEFAULT_RULES,
        battleLog: Array.from({ length: 30 }, (_, i) => entry(i + 1)),
    }) as unknown as BattleScene;

const rollbackButtons = () =>
    screen.queryAllByRole('button', { name: /Відмінити дію/ });

describe('undoing an action from the battle log', () => {
    it('the DM of a running battle can undo every entry', () => {
        scene.battle = battle('active');
        renderWithConfirm(<BattleLog />);

        expect(rollbackButtons()).toHaveLength(30);
    });

    it('after the battle only the entries that still have a snapshot', () => {
        scene.battle = battle('completed');
        renderWithConfirm(<BattleLog />);

        expect(rollbackButtons()).toHaveLength(
            BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE
        );
    });

    it('no entry can be undone while another action is on its way', () => {
        scene.anyPending = true;
        scene.battle = battle('active');
        renderWithConfirm(<BattleLog />);

        expect(
            rollbackButtons().every((b) => (b as HTMLButtonElement).disabled)
        ).toBe(true);
    });

    it('a player sees no button', () => {
        scene.isDM = false;
        scene.battle = battle('active');
        renderWithConfirm(<BattleLog />);

        expect(screen.getAllByText('Ліра').length).toBeGreaterThan(0);
        expect(rollbackButtons()).toHaveLength(0);
    });

    it('asks first, then rolls back to the state before the chosen entry', async () => {
        scene.battle = battle('active');
        renderWithConfirm(<BattleLog />);

        await act(async () => void fireEvent.click(rollbackButtons()[2]));
        expect(scene.rollback).not.toHaveBeenCalled();

        await act(
            async () =>
                void fireEvent.click(
                    screen.getByRole('button', { name: 'Підтвердити' })
                )
        );
        expect(scene.rollback).toHaveBeenCalledWith({ actionIndex: 28 });
    });
});

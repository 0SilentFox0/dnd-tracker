// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/components/battle/dm/tools/DmToolsDrawer', () => ({
    DmToolsDrawer: ({
        onOpen,
        dm,
    }: {
        onOpen: { plan: () => void };
        dm: { row: { onChangeHp: (p: unknown) => void } };
    }) => (
        <>
            <button onClick={onOpen.plan}>open-plan</button>
            <button onClick={() => dm.row.onChangeHp(shown.current)}>
                open-hp
            </button>
        </>
    ),
}));

const shown = vi.hoisted(() => ({ current: null as unknown }));

vi.mock('@/components/battle/plan/BattlePlanEditor', () => ({
    BattlePlanEditor: ({ addToReserve }: { addToReserve: () => void }) => (
        <button onClick={addToReserve}>to-reserve</button>
    ),
}));
vi.mock('@/components/battle/dm/dialogs/AddParticipantDialog', () => ({
    AddParticipantDialog: ({
        open,
        defaultReserved,
    }: {
        open: boolean;
        defaultReserved: boolean;
    }) =>
        open ? (
            <div data-testid="add">{defaultReserved ? 'reserved' : 'field'}</div>
        ) : null,
}));
vi.mock('@/components/battle/dm/dialogs/AwaitingDmDialog', () => ({
    AwaitingDmDialog: () => null,
}));
vi.mock('@/components/battle/wizards/SpellBook', () => ({
    SpellBook: () => null,
}));

import { DmPanel } from '../DmPanel';

import '@/components/systems/registry';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';

enableRealIntl();

afterEach(cleanup);

describe('DmPanel battle plan', () => {
    it('addToReserve closes the editor and opens the add dialog on reserve', () => {
        const scene = fakeScene({ isDM: true });

        render(<DmPanel />, { wrapper: scene.wrapper });

        fireEvent.click(screen.getByText('open-plan'));
        fireEvent.click(screen.getByText('to-reserve'));

        expect(screen.queryByText('to-reserve')).toBeNull();
        expect(screen.getByTestId('add').textContent).toBe('reserved');
    });
});

describe('DmPanel change HP', () => {
    it('shows the HP the battle has now, not the one of the click', () => {
        const scene = fakeScene({ isDM: true });

        const view = render(<DmPanel />, { wrapper: scene.wrapper });

        shown.current = scene.gob;
        fireEvent.click(screen.getByText('open-hp'));

        const { battle } = scene.value;

        battle.initiativeOrder = battle.initiativeOrder.map((p) =>
            p.basicInfo.id === 'gob'
                ? { ...p, combatStats: { ...p.combatStats, currentHp: 7 } }
                : p
        );
        view.rerender(<DmPanel />);

        expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe(
            '7'
        );
    });
});

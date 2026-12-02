// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

vi.mock('@/components/hud/fonts', () => ({
    hudFontClassName: '',
    HUD_SURFACE: 'hud-surface',
}));
vi.mock('@/components/battle/dm/tools/DmToolsDrawer', () => ({
    DmToolsDrawer: ({ onOpen }: { onOpen: { plan: () => void } }) => (
        <button onClick={onOpen.plan}>open-plan</button>
    ),
}));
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

vi.unmock('next-intl');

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

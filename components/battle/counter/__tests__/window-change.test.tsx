// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CounterWindowDialog } from '../CounterWindowDialog';
import { ReactionWindowDialog } from '../ReactionWindowDialog';

const view = vi.hoisted(() => ({ value: undefined as unknown }));

vi.mock('@/components/ui/responsive-dialog', () => ({
    ResponsiveDialog: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
}));
vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({ value }: { value: string }) => <output>{value}</output>,
}));
vi.mock('@/lib/hooks/battle', () => ({
    useCounterWindow: () => view.value,
    useReactionWindow: () => view.value,
}));
vi.mock('@/lib/i18n/react/use-text', () => ({ useText: () => () => '' }));

afterEach(cleanup);

const base = (windowId: string, offer: object) => ({
    window: { windowId, trigger: { on: 'hitAgainst' } },
    isDM: false,
    caster: 'Mage',
    attacker: 'Orc',
    target: 'Hero',
    secondsLeft: 7,
    isPending: false,
    counter: vi.fn(),
    react: vi.fn(),
    pass: vi.fn(),
    closeAll: vi.fn(),
    offers: [
        {
            offer,
            name: 'Hero',
            canCounter: true,
            canReact: true,
            passForPlayer: false,
        },
    ],
});

describe('the next window that follows without a gap', () => {
    it('a reaction window offers its own option, not the one picked in the last one', () => {
        view.value = base('w1', {
            reactorId: 'h',
            options: [{ id: 'shield', label: 'Shield', slotLevels: [] }],
        });

        const { rerender } = render(<ReactionWindowDialog />);

        const next = base('w2', {
            reactorId: 'h',
            options: [{ id: 'rebuke', label: 'Rebuke', slotLevels: [] }],
        });

        view.value = next;
        rerender(<ReactionWindowDialog />);

        fireEvent.click(screen.getByText(/\.react$/));

        expect(next.react).toHaveBeenCalledWith(
            next.offers[0].offer,
            'rebuke',
            undefined
        );
    });

    it('a counter window sends a slot level the new offer has', () => {
        view.value = base('w1', { reactorId: 'h', slotLevels: [3] });

        const { rerender } = render(<CounterWindowDialog />);

        const next = base('w2', { reactorId: 'h', slotLevels: [5] });

        view.value = next;
        rerender(<CounterWindowDialog />);

        fireEvent.click(screen.getByText(/\.counter$/));

        expect(next.counter).toHaveBeenCalledWith(next.offers[0].offer, 5);
    });
});

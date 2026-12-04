// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OfferCard, WindowDialog } from '../WindowDialog';

vi.mock('@/components/ui/responsive-dialog', () => ({
    ResponsiveDialog: ({
        children,
        footer,
    }: {
        children: React.ReactNode;
        footer: React.ReactNode;
    }) => (
        <div>
            {children}
            {footer}
        </div>
    ),
}));

afterEach(cleanup);

const dialog = (isDM: boolean, onCloseAll = vi.fn()) =>
    render(
        <WindowDialog
            title="T"
            description="D"
            secondsLeft={5}
            closeAll={
                isDM
                    ? { label: 'Close all', isPending: false, onClick: onCloseAll }
                    : undefined
            }
        >
            <OfferCard
                name="Hero"
                passLabel="Pass"
                isPending={false}
                onPass={() => undefined}
            />
        </WindowDialog>
    );

describe('WindowDialog', () => {
    it('shows the countdown and offers, close-all only for the DM', () => {
        const onCloseAll = vi.fn();

        dialog(true, onCloseAll);

        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('Hero')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Close all'));

        expect(onCloseAll).toHaveBeenCalled();
    });

    it('hides close-all for players', () => {
        dialog(false);

        expect(screen.queryByText('Close all')).toBeNull();
    });
});

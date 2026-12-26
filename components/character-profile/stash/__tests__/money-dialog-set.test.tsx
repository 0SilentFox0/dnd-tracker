// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MoneyDialog } from '../MoneyDialog';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

const send = vi.hoisted(() => vi.fn());

enableRealIntl();
vi.mock('../../ProfileContext', () => ({
    useProfile: () => ({ campaignId: 'c', characterId: 'h' }),
}));
vi.mock('@/lib/hooks/characters/inventory/useStash', () => ({
    useStashAction: () => ({ mutateAsync: send, isPending: false }),
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => vi.fn(),
}));

afterEach(cleanup);

beforeEach(() => send.mockReset());

const open = async (onOpenChange = vi.fn()) => {
    mockMatchMedia(false);
    await renderWithIntl(
        <MoneyDialog
            mode="set"
            purse={{ gp: 5, sp: 3, cp: 1 }}
            open
            onOpenChange={onOpenChange}
        />,
        { locale: 'en', namespaces: ['common', 'validation', 'inventory'] }
    );

    return {
        fields: screen.getAllByRole('spinbutton'),
        confirm: screen.getByRole('button', { name: 'Confirm' }),
        onOpenChange,
    };
};

describe('MoneyDialog, set', () => {
    it('sends only the coins that were changed', async () => {
        const { fields, confirm } = await open();

        fireEvent.change(fields[1], { target: { value: '7' } });
        fireEvent.click(confirm);

        await waitFor(() =>
            expect(send.mock.calls).toEqual([[{ action: 'setMoney', sp: 7 }]])
        );
    });

    it('does not take an emptied field for zero', async () => {
        const { fields, confirm } = await open();

        fireEvent.change(fields[0], { target: { value: '' } });

        expect(confirm).toHaveProperty('disabled', true);
    });

    it('only closes when nothing was changed', async () => {
        const { confirm, onOpenChange } = await open();

        fireEvent.click(confirm);

        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
        expect(send).not.toHaveBeenCalled();
    });
});

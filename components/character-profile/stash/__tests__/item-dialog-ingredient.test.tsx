// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ItemDialog } from '../ItemDialog';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

const mutateAsync = vi.fn();

enableRealIntl();
vi.mock('../../ProfileContext', () => ({
    useProfile: () => ({ campaignId: 'c', characterId: 'h' }),
}));
vi.mock('@/lib/hooks/characters', () => ({
    useStashAction: () => ({ mutateAsync, isPending: false }),
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => vi.fn(),
    useGuardedClose: (_dirty: boolean, close: () => void) => close,
}));

afterEach(() => {
    cleanup();
    mutateAsync.mockReset();
});

const render = (item: Parameters<typeof ItemDialog>[0]['item']) => {
    mockMatchMedia(false);

    return renderWithIntl(
        <ItemDialog item={item} open onOpenChange={vi.fn()} />,
        { locale: 'en', namespaces: ['common', 'validation', 'inventory'] }
    );
};

describe('ItemDialog ingredient fields', () => {
    it('sends worthGp and a slug ingredient', async () => {
        await render(null);
        fireEvent.change(screen.getByLabelText('Name'), {
            target: { value: 'Gem' },
        });
        fireEvent.change(screen.getByLabelText('Worth, gp'), {
            target: { value: '50' },
        });
        fireEvent.change(screen.getByLabelText('Ingredient for… (optional)'), {
            target: { value: 'Diamond Dust' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() =>
            expect(mutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'addItem',
                    name: 'Gem',
                    worthGp: 50,
                    ingredient: 'diamond-dust',
                })
            )
        );
    });

    it('accepts a Cyrillic alias', async () => {
        await render(null);
        fireEvent.change(screen.getByLabelText('Name'), {
            target: { value: 'Gem' },
        });
        fireEvent.change(screen.getByLabelText('Ingredient for… (optional)'), {
            target: { value: 'Рубін пил' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() =>
            expect(mutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({ ingredient: 'рубін-пил' })
            )
        );
    });

    it('closes an untouched item without a request', async () => {
        await render({ id: 'i', name: 'Key', quantity: 1, consumable: false });
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(mutateAsync).not.toHaveBeenCalled();
    });

    it('sends only what was changed: a potion used meanwhile stays used', async () => {
        await render({
            id: 'i',
            name: 'Potion',
            quantity: 3,
            consumable: true,
            worthGp: 5,
        });
        fireEvent.change(screen.getByLabelText('Name'), {
            target: { value: 'Red potion' },
        });
        fireEvent.change(screen.getByLabelText('Worth, gp'), {
            target: { value: '' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() =>
            expect(mutateAsync).toHaveBeenCalledWith({
                action: 'editItem',
                itemId: 'i',
                name: 'Red potion',
                worthGp: null,
            })
        );
    });

    it('sends an edited quantity as the difference', async () => {
        await render({
            id: 'i',
            name: 'Potion',
            quantity: 3,
            consumable: true,
        });
        fireEvent.change(screen.getByLabelText('Quantity'), {
            target: { value: '5' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() =>
            expect(mutateAsync).toHaveBeenCalledWith({
                action: 'editItem',
                itemId: 'i',
                quantityChange: 2,
            })
        );
    });
});

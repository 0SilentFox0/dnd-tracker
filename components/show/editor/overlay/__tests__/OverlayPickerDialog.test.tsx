// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OverlayPickerDialog } from '../OverlayPickerDialog';

import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();
vi.mock('@/lib/hooks/show', () => ({
    useShowMediaSearch: () => ({
        options: [
            { type: 'unit', id: 'u1', label: 'Imp', imageUrl: 'https://x/a.png' },
        ],
        loading: false,
        lookup: vi.fn(),
    }),
}));
vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: () => null,
}));

afterEach(cleanup);

const setup = () => {
    const onPick = { upload: vi.fn().mockResolvedValue(undefined), content: vi.fn() };

    render(
        <OverlayPickerDialog
            campaignId="c"
            open
            onOpenChange={vi.fn()}
            onPick={onPick}
        />,
        { wrapper: IntlWrapper }
    );

    return onPick;
};

describe('OverlayPickerDialog', () => {
    it('picking a campaign result calls onPick.content', () => {
        const onPick = setup();

        fireEvent.mouseDown(screen.getByRole('tab', { name: 'З кампанії' }));
        fireEvent.click(screen.getByRole('tab', { name: 'З кампанії' }));
        fireEvent.click(screen.getByText('Imp'));

        expect(onPick.content).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'u1', type: 'unit' })
        );
    });

    it('a chosen file goes to onPick.upload', () => {
        const onPick = setup();

        const file = new File(['x'], 'a.png', { type: 'image/png' });

        fireEvent.change(screen.getByLabelText('Обрати файл', { selector: 'input' }), {
            target: { files: [file] },
        });

        expect(onPick.upload).toHaveBeenCalledWith(file);
    });
});

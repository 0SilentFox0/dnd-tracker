// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CopySlidesDialog } from '../CopySlidesDialog';

const copy = vi.fn(() => Promise.resolve(true));

vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: () => null,
}));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/common')>()),
    useNotify: () => vi.fn(),
}));
vi.mock('@/lib/hooks/show', () => ({
    useDecks: () => ({
        data: [
            { id: 'd1', title: 'Current', slideCount: 3 },
            { id: 'd2', title: 'Other', slideCount: 1 },
        ],
    }),
    useCopySlides: () => ({ copy, pending: false }),
}));
vi.mock('@/components/ui/select-field', () => ({
    SelectField: (p: {
        options: { value: string; label: string }[];
        onValueChange(v: string): void;
    }) => (
        <ul>
            {p.options.map((o) => (
                <li key={o.value}>
                    <button
                        type="button"
                        onClick={() => p.onValueChange(o.value)}
                    >
                        {o.label}
                    </button>
                </li>
            ))}
        </ul>
    ),
}));

afterEach(() => {
    cleanup();
    copy.mockClear();
});

const source = {
    deckId: 'd1',
    slideId: 'b',
    slides: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
};

describe('CopySlidesDialog', () => {
    it('does not offer the current deck and pre-checks the clicked slide', () => {
        render(
            <CopySlidesDialog
                campaignId="c1"
                source={source}
                onClose={vi.fn()}
            />
        );

        expect(screen.queryByText('Current (3)')).toBeNull();
        expect(screen.getByText('Other (1)')).toBeTruthy();

        const boxes = screen.getAllByRole('checkbox');

        expect(boxes.map((b) => b.getAttribute('aria-checked'))).toEqual([
            'false',
            'true',
            'false',
        ]);
    });

    it('saves first, then copies the checked ids in deck order', async () => {
        const order: string[] = [];

        const beforeCopy = vi.fn(async () => {
            order.push('save');

            return true;
        });

        copy.mockImplementationOnce(() => {
            order.push('copy');

            return Promise.resolve(true);
        });

        const onClose = vi.fn();

        render(
            <CopySlidesDialog
                campaignId="c1"
                source={source}
                onClose={onClose}
                beforeCopy={beforeCopy}
            />
        );

        fireEvent.click(screen.getByText('Other (1)'));
        fireEvent.click(screen.getAllByRole('checkbox')[0]);
        fireEvent.click(screen.getByText('showEditor.copySlides.submit'));

        await vi.waitFor(() => expect(onClose).toHaveBeenCalled());

        expect(order).toEqual(['save', 'copy']);
        expect(copy).toHaveBeenCalledWith('d2', {
            fromDeckId: 'd1',
            slideIds: ['a', 'b'],
        });
    });

    it('disables submit with nothing checked', () => {
        render(
            <CopySlidesDialog
                campaignId="c1"
                source={source}
                onClose={vi.fn()}
            />
        );

        fireEvent.click(screen.getByText('Other (1)'));
        fireEvent.click(screen.getAllByRole('checkbox')[1]);

        expect(
            (
                screen.getByText(
                    'showEditor.copySlides.submit'
                ) as HTMLButtonElement
            ).disabled
        ).toBe(true);
    });
});

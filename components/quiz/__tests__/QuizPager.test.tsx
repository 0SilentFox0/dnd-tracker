// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizPager } from '@/components/quiz/QuizPager';

afterEach(cleanup);

const labels = { prev: 'Back', next: 'Next', progress: '2 / 3' };

describe('QuizPager', () => {
    it('renders nothing for a single page', () => {
        const { container } = render(
            <QuizPager page={0} pages={1} onPage={vi.fn()} labels={labels} />
        );

        expect(container).toBeEmptyDOMElement();
    });

    it('moves between pages and disables the ends', () => {
        const onPage = vi.fn();

        render(<QuizPager page={1} pages={3} onPage={onPage} labels={labels} />);
        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        fireEvent.click(screen.getByRole('button', { name: 'Back' }));
        expect(onPage).toHaveBeenNthCalledWith(1, 2);
        expect(onPage).toHaveBeenNthCalledWith(2, 0);
        cleanup();
        render(<QuizPager page={0} pages={3} onPage={onPage} labels={labels} />);
        expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    });
});

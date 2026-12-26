// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FeedbackBoard } from '@/components/admin/FeedbackBoard';

const retry = vi.fn();

vi.mock('@/lib/hooks/feedback', () => ({
    useAdminFeedback: () => ({
        items: [],
        loading: false,
        error: true,
        hasMore: false,
        loadingMore: false,
        refreshing: false,
        loadMore: vi.fn(),
        refresh: vi.fn(),
        selection: {
            id: 'f1',
            select: vi.fn(),
            details: null,
            failed: true,
            retry,
        },
        status: { change: vi.fn(), saving: false },
    }),
}));

describe('FeedbackBoard', () => {
    afterEach(cleanup);

    it('a detail that failed says so and can be asked again', () => {
        render(<FeedbackBoard />);

        const dialog = screen.getByRole('dialog');

        expect(dialog.textContent).toContain('admin.feedback.error');
        expect(dialog.textContent).not.toContain('admin.feedback.loading');

        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.retry' })
        );
        expect(retry).toHaveBeenCalled();
    });
});

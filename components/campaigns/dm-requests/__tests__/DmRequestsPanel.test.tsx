// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    data: [] as unknown[],
    focus: null as string | null,
    failed: false,
}));

const mutate = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
    useSearchParams: () => ({ get: () => state.focus }),
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useDmRequests: () =>
        state.failed
            ? { isError: true, error: new Error('boom'), refetch: vi.fn() }
            : { data: state.data },
    useAnswerDmRequest: () => ({ mutate, isPending: false }),
}));

import { DmRequestsPanel } from '../DmRequestsPanel';

const req = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    characterId: 'ch',
    characterName: 'Hero',
    spellName: 'Augury',
    question: 'Trap?',
    answer: null,
    answeredAt: null,
    createdAt: new Date().toISOString(),
    ...over,
});

beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(state, { data: [], focus: null, failed: false });
});

afterEach(cleanup);

describe('DmRequestsPanel', () => {
    it('renders nothing without requests', () => {
        const { container } = render(<DmRequestsPanel campaignId="c1" />);

        expect(container.textContent).toBe('');
    });

    it('a failed load is said, not shown as no requests', () => {
        state.failed = true;
        render(<DmRequestsPanel campaignId="c1" />);

        expect(screen.getByRole('alert')).toBeTruthy();
    });

    it('answers an unanswered request', () => {
        state.data = [req('a')];

        render(<DmRequestsPanel campaignId="c1" />);

        fireEvent.change(
            screen.getByLabelText('characters.dmRequests.answerLabel'),
            { target: { value: ' Safe ' } }
        );
        fireEvent.click(screen.getByText('characters.dmRequests.send'));

        expect(mutate).toHaveBeenCalledWith({ id: 'a', answer: 'Safe' });
    });

    it('an answered request is collapsed until edited, ?request= expands it', () => {
        state.data = [req('a', { answer: 'Yes' })];

        const { unmount } = render(<DmRequestsPanel campaignId="c1" />);

        expect(
            screen.queryByLabelText('characters.dmRequests.answerLabel')
        ).toBeNull();

        fireEvent.click(screen.getByText('characters.dmRequests.edit'));

        expect(
            screen.getByLabelText('characters.dmRequests.answerLabel')
        ).toBeTruthy();

        unmount();
        state.focus = 'a';
        render(<DmRequestsPanel campaignId="c1" />);

        expect(
            screen.getByLabelText('characters.dmRequests.answerLabel')
        ).toBeTruthy();
    });
});

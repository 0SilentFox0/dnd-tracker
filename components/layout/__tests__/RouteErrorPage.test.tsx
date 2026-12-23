// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RouteErrorPage } from '@/components/layout/RouteErrorPage';

const mocks = vi.hoisted(() => ({ refresh: vi.fn(), pathname: '/campaigns' }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: mocks.refresh }),
    usePathname: () => mocks.pathname,
}));

function open(pathname: string, digest?: string) {
    mocks.pathname = pathname;

    const reset = vi.fn();

    const error = Object.assign(
        new Error('Cannot read properties of undefined'),
        { digest }
    );

    render(<RouteErrorPage error={error} reset={reset} />);

    return reset;
}

const hrefs = () =>
    screen.getAllByRole('link').map((link) => link.getAttribute('href'));

describe('RouteErrorPage', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('shows a translated text and the digest, never the raw error', () => {
        open('/campaigns/c1/journal', '1234');

        const alert = screen.getByRole('alert');

        expect(alert.textContent).toContain('common.states.error');
        expect(alert.textContent).toContain('1234');
        expect(alert.textContent).not.toContain('Cannot read');
    });

    it('fetches the segment again before it leaves the error state', () => {
        const reset = open('/campaigns/c1/journal');

        fireEvent.click(
            screen.getByRole('button', { name: 'common.states.retry' })
        );

        expect(mocks.refresh).toHaveBeenCalledOnce();
        expect(reset).toHaveBeenCalledOnce();
        expect(mocks.refresh.mock.invocationCallOrder[0]).toBeLessThan(
            reset.mock.invocationCallOrder[0]
        );
    });

    it('offers the campaign as a way out, except on its own page', () => {
        open('/campaigns/c1/journal');
        expect(hrefs()).toEqual(['/campaigns/c1', '/campaigns']);
        cleanup();

        open('/campaigns/c1');
        expect(hrefs()).toEqual(['/campaigns']);
        cleanup();

        open('/settings/profile');
        expect(hrefs()).toEqual(['/campaigns']);
    });
});

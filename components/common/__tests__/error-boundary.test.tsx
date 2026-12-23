// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorBoundary } from '@/components/common/ErrorBoundary';

let broken = true;

const error = vi.spyOn(console, 'error');

function Child() {
    if (broken) throw new Error('boom');

    return <p>child</p>;
}

const screenOf = (resetKey: string, onError?: () => void) => (
    <div>
        <p>neighbour</p>
        <ErrorBoundary
            resetKey={resetKey}
            onError={onError}
            fallback={(retry) => <button onClick={retry}>retry</button>}
        >
            <Child />
        </ErrorBoundary>
    </div>
);

beforeEach(() => {
    broken = true;
    error.mockReset();
    error.mockImplementation(() => undefined);
});

afterEach(cleanup);

describe('ErrorBoundary', () => {
    it('replaces only its own children and reports the crash once', () => {
        const onError = vi.fn();

        render(screenOf('1', onError));

        expect(screen.getByText('neighbour')).toBeTruthy();
        expect(screen.getByText('retry')).toBeTruthy();
        expect(onError).toHaveBeenCalledTimes(1);
        expect(error).toHaveBeenCalledTimes(1);
    });

    it('mounts the children again on retry', () => {
        render(screenOf('1'));

        broken = false;
        fireEvent.click(screen.getByText('retry'));

        expect(screen.getByText('child')).toBeTruthy();
    });

    it('stays failed on a rerender and recovers with a new reset key', () => {
        const { rerender } = render(screenOf('1'));

        broken = false;
        rerender(screenOf('1'));
        expect(screen.queryByText('child')).toBeNull();

        rerender(screenOf('2'));
        expect(screen.getByText('child')).toBeTruthy();
    });

    it('keeps healthy children mounted when the reset key changes', () => {
        broken = false;

        const { rerender } = render(screenOf('1'));

        const node = screen.getByText('child');

        rerender(screenOf('2'));

        expect(screen.getByText('child')).toBe(node);
    });

    it('renders nothing without a fallback', () => {
        const { container } = render(
            <ErrorBoundary resetKey="1">
                <Child />
            </ErrorBoundary>
        );

        expect(container.textContent).toBe('');
    });
});

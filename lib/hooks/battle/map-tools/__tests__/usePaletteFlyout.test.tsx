// @vitest-environment happy-dom
import { useEffect, useRef } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { usePaletteFlyout } from '../usePaletteFlyout';

type Id = 'a' | 'b';

const box: { api: ReturnType<typeof usePaletteFlyout<Id>> | null } = {
    api: null,
};

const api = new Proxy({} as NonNullable<typeof box.api>, {
    get: (_, key) => (box.api as never)[key],
});

function Harness() {
    const root = useRef<HTMLDivElement>(null);

    const flyout = usePaletteFlyout<Id>(root);

    useEffect(() => {
        box.api = flyout;
    });

    return (
        <div>
            <div ref={root} data-testid="root">
                <span data-testid="inside" />
            </div>
            <span data-testid="outside" />
            <div role="dialog">
                <span data-testid="in-dialog" />
            </div>
        </div>
    );
}

afterEach(cleanup);

describe('usePaletteFlyout', () => {
    it('starts closed, toggles and switches between groups', () => {
        render(<Harness />);

        expect(api.open).toBeNull();

        act(() => api.toggle('a'));
        expect(api.open).toBe('a');

        act(() => api.toggle('b'));
        expect(api.open).toBe('b');

        act(() => api.toggle('b'));
        expect(api.open).toBeNull();
    });

    it('closes on Escape and swallows it so later handlers skip it', () => {
        render(<Harness />);

        act(() => api.toggle('a'));

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            cancelable: true,
        });

        act(() => {
            window.dispatchEvent(event);
        });

        expect(api.open).toBeNull();
        expect(event.defaultPrevented).toBe(true);
    });

    it('stops later Escape listeners so an active tool keeps running', () => {
        render(<Harness />);

        const later = vi.fn();

        window.addEventListener('keydown', later);

        act(() => api.toggle('a'));
        act(() => {
            window.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
            );
        });

        expect(later).not.toHaveBeenCalled();

        window.removeEventListener('keydown', later);
    });

    it('leaves Escape pressed inside a dialog to the dialog', () => {
        const view = render(<Harness />);

        act(() => api.toggle('a'));
        fireEvent.keyDown(view.getByTestId('in-dialog'), { key: 'Escape' });

        expect(api.open).toBe('a');
    });

    it('leaves Escape alone while closed', () => {
        render(<Harness />);

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            cancelable: true,
        });

        window.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(false);
    });

    it('closes on an outside pointerdown but not inside or in a portal', () => {
        const view = render(<Harness />);

        act(() => api.toggle('a'));

        fireEvent.pointerDown(view.getByTestId('inside'));
        fireEvent.pointerDown(view.getByTestId('in-dialog'));
        expect(api.open).toBe('a');

        fireEvent.pointerDown(view.getByTestId('outside'));
        expect(api.open).toBeNull();
    });

    it('does not listen while closed', () => {
        const add = vi.spyOn(document, 'addEventListener');

        render(<Harness />);

        expect(add.mock.calls.some(([type]) => type === 'pointerdown')).toBe(
            false
        );

        add.mockRestore();
    });
});

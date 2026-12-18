// @vitest-environment happy-dom
import { useRef } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useEditorKeys } from '../useEditorKeys';

const handle = vi.fn(() => true);

function Host() {
    const rootRef = useRef<HTMLDivElement>(null);

    useEditorKeys({ rootRef, handle });

    return (
        <div ref={rootRef} tabIndex={-1}>
            <input type="text" data-testid="field" />
        </div>
    );
}

afterEach(() => {
    cleanup();
    handle.mockClear();
});

describe('useEditorKeys', () => {
    it('hides keys from bubble-phase window listeners while mounted only', () => {
        const page = vi.fn();

        window.addEventListener('keydown', page);

        const { unmount } = render(<Host />);

        fireEvent.keyDown(document.body, { code: 'KeyH', key: 'h' });

        expect(page).not.toHaveBeenCalled();

        unmount();

        fireEvent.keyDown(document.body, { code: 'KeyH', key: 'h' });

        expect(page).toHaveBeenCalledTimes(1);

        window.removeEventListener('keydown', page);
    });

    it('leaves typing in a text input untouched', () => {
        const { getByTestId } = render(<Host />);

        const own = vi.fn();

        const input = getByTestId('field');

        input.addEventListener('keydown', own);
        fireEvent.keyDown(input, { key: 'b' });

        expect(own).toHaveBeenCalledTimes(1);
        expect(handle).not.toHaveBeenCalled();
    });

    it('calls handle once for Ctrl+Z', () => {
        render(<Host />);

        fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });

        expect(handle).toHaveBeenCalledTimes(1);
    });

    it('focuses the root on mount', () => {
        const { container } = render(<Host />);

        expect(document.activeElement).toBe(container.firstChild);
    });
});
